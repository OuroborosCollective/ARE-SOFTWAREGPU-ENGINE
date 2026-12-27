"""Real GLB decoding, independent skin oracle, native buffers and bounded failures."""
import copy
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import tempfile
import unittest
import numpy as np

from software_gpu.research.model_probe import load_asset, write_scene, run_model, build_model_probe, read_glb, accessor, decode_output
from software_gpu.tests.fixtures.model_fixture import make_glb
from software_gpu.research.native_symbolic import FLAGS, NATIVE, compiler
from tools.model_reference import pose
from tools.benchmark_models import reference_sample_times


class TestModelProbe(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory(prefix='are-model-probe-')
        cls.root = Path(cls.temp.name)
        cls.exe, cls.build = build_model_probe(cls.root/'native')

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def asset(self, profile='diagnostic', **kwargs):
        path = self.root/'fixture.glb'
        entry = make_glb(path, **kwargs)
        return load_asset(path, entry, profile=profile)

    def test_reference_sample_times_are_independent_of_repeat_count(self):
        fifteen = reference_sample_times(12.0, 15)
        thirty = reference_sample_times(12.0, 30)
        self.assertEqual(fifteen, thirty[:15])
        self.assertEqual(thirty[0], thirty[15])
        self.assertEqual(thirty[-1], 12.0)

    def run_asset(self, asset, times=(0,1,2,3), **kwargs):
        path = self.root/'request.bin'
        projection=kwargs.pop('projection','orthographic');camera=kwargs.pop('camera',None)
        render_profile=kwargs.pop('render_profile','diagnostic')
        write_scene(path, [dict(asset=asset, clip=0 if asset['clips'] else None)], list(times), 64, 16,
                    projection=projection,camera=camera,render_profile=render_profile)
        return run_model(self.exe, path, render_profile=render_profile, **kwargs)

    def test_twelve_influences_clamping_step_slerp_and_mesh_cancellation(self):
        a = self.asset(interleaved=True)
        times = [0, .2, 1, 2, 3]
        out = self.run_asset(a, times, mode='pose')
        for t, frame in zip(times,out['poses']):
            np.testing.assert_allclose(frame[0], pose(a,0,t), rtol=1e-13, atol=1e-13)
        # Wolfram's independent rational calculation: all twelve weighted joints.
        np.testing.assert_allclose(out['poses'][0][0][0], [28/3,2,3], atol=2e-7, rtol=0)
        self.assertGreater(abs(out['poses'][0][0][0,0]-4), 5)  # Dropping weights 5..12 is wrong.
        self.assertEqual(a['metadata']['maximum_nonzero_influences'],12)
        self.assertEqual(len(a['clips']),1)

    def test_parent_and_inverse_bind_and_static_matrix(self):
        a = self.asset()
        a['nodes'][2]['parent'] = 1
        a['inverse_bind'][1,0,3] = -2
        # Shortest-arc equivalent endpoint: sign-flipped quaternion.
        a['clips'][0]['channels'][0]['values'][1] = [0,0,-.7071067811865476,-.7071067811865476]
        out = self.run_asset(a,[.5,1.5],mode='pose')
        for t,f in zip([.5,1.5],out['poses']):
            np.testing.assert_allclose(f[0],pose(a,0,t),rtol=1e-13,atol=1e-13)
        a = self.asset(static=True)
        a['nodes'][0]['matrix'][:3,3] = [2,3,4]
        actual = self.run_asset(a,[0],mode='pose')['poses'][0][0]
        np.testing.assert_array_equal(actual,a['positions']+[2,3,4])

    def test_native_animation_frames_and_worker_parity(self):
        a = self.asset()
        one = self.run_asset(a,repeats=4,workers=1)
        four = self.run_asset(a,repeats=4,workers=4)
        for key in ('frames','resolved','depth'):
            np.testing.assert_array_equal(one[key],four[key])
        self.assertNotEqual(four['receipt']['frame_sha256'][0],four['receipt']['frame_sha256'][1])
        self.assertEqual(four['receipt']['frame_sha256'][2],four['receipt']['frame_sha256'][3])
        self.assertTrue(four['receipt']['full_buffer_parity'])
        self.assertFalse(self.build['python_in_runtime'])
        receipt=four['receipt']
        self.assertEqual(receipt['candidate_frame_hashes'][0]['rgba_sha256'],receipt['frame_sha256'][0])
        self.assertEqual(receipt['baseline_frame_hashes'][0]['depth_sha256'],receipt['candidate_frame_hashes'][0]['depth_sha256'])
        self.assertEqual(len(receipt['baseline_frame_timings']),4)
        self.assertEqual(len(receipt['candidate_frame_timings']),4)
        for frame in receipt['candidate_frame_timings']:
            self.assertGreater(frame['sample_writes'],0)
            self.assertLessEqual(frame['shaded_samples'],frame['sample_writes'])
            self.assertEqual(frame['texture_sample_calls'],0)
            self.assertEqual(frame['frame_total_ms'],receipt['candidate_total_ms'][frame['frame']])
            for field in ('animated_pose_ms','static_pose_ms','triangle_prepare_ms','handoff_ms',
                          'render_setup_ms','rasterization_ms','msaa_ms','aa_ms','scheduler_binning_ms'):
                self.assertGreaterEqual(frame[field],0)
            for field in ('render_setup_worker_work_ms','rasterization_worker_work_ms',
                          'msaa_worker_work_ms','aa_worker_work_ms'):
                self.assertGreaterEqual(frame[field],0)

    def test_perspective_profile_and_dynamic_clipping_keep_worker_parity(self):
        asset=self.asset()
        camera=dict(eye=[0,0,0],target=[0,0,-1],up=[0,1,0],fov_y_degrees=60,near=.08,far=.30)
        times=[0,1,2,3]
        one=self.run_asset(asset,times,projection='perspective',camera=camera,workers=1,repeats=4)
        four=self.run_asset(asset,times,projection='perspective',camera=camera,workers=4,repeats=4)
        for key in ('frames','resolved','depth'):
            np.testing.assert_array_equal(one[key],four[key])
        receipt=four['receipt'];self.assertEqual(receipt['projection'],'perspective')
        details=receipt['candidate_frame_timings'];counts=[frame['projected_triangles'] for frame in details]
        self.assertGreater(len(set(counts)),1)
        self.assertIn(0,counts);self.assertGreater(max(counts),0)
        self.assertTrue(any(frame['clipped_input_triangles']>0 for frame in details))
        self.assertTrue(any(frame['culled_input_triangles']>0 for frame in details))
        self.assertTrue(all(frame['projected_triangles']<=7*receipt['triangles'] for frame in details))
        self.assertTrue(receipt['full_buffer_parity'])

    def test_aremdl03_imports_glb_maps_and_keeps_serial_baseline_bio_parity(self):
        asset=self.asset(profile='pbr',surface=True)
        self.assertEqual(asset['normals'].shape,(3,3));self.assertEqual(asset['uvs'].shape,(3,2))
        self.assertEqual(len(asset['textures']),3)
        self.assertEqual([t['srgb'] for t in asset['textures']],[True,False,False])
        camera=dict(eye=[0,0,4],target=[0,0,0],up=[0,1,0],fov_y_degrees=50,near=.1,far=20)
        path=self.root/'pbr-input.bin'
        meta=write_scene(path,[dict(asset=asset,clip=0)],[0,1],64,16,projection='perspective',camera=camera,render_profile='pbr')
        self.assertEqual(meta['protocol'],'are.model-input.v3')
        self.assertEqual(meta['textures'],3);self.assertEqual(meta['materials'],1)
        one=self.run_asset(asset,[0,1],projection='perspective',camera=camera,render_profile='pbr',workers=1,repeats=2)
        four=self.run_asset(asset,[0,1],projection='perspective',camera=camera,render_profile='pbr',workers=4,repeats=2)
        for key in ('frames','resolved','depth'):
            np.testing.assert_array_equal(one[key],four[key])
        self.assertGreater(int(np.any(four['frames'][0,:,:,:3],axis=2).sum()),0)
        self.assertGreater(len(np.unique(four['frames'][0].reshape(-1,4),axis=0)),8)
        receipt=four['receipt']
        self.assertEqual(receipt['protocol'],'are.model-probe.receipt.v2')
        self.assertEqual(receipt['render_profile'],'pbr')
        self.assertEqual((receipt['textures'],receipt['materials']),(3,1))
        self.assertEqual(receipt['color_pipeline'],'linear-msaa>exposure>reinhard>srgb>fxaa-srgb')
        self.assertTrue(receipt['full_buffer_parity'])
        self.assertGreater(receipt['candidate_frame_timings'][0]['shaded_samples'],0)
        self.assertGreater(receipt['candidate_frame_timings'][0]['texture_sample_calls'],0)

    def test_studio_lighting_changes_real_shading_but_preserves_depth_and_replay(self):
        asset=self.asset(profile='pbr',surface=True,static=True)
        options=dict(projection='perspective',render_profile='pbr',repeats=1)
        legacy=self.run_asset(asset,[0],workers=1,**options)
        explicit=self.run_asset(asset,[0],workers=1,lighting_profile='legacy',**options)
        studio=self.run_asset(asset,[0],workers=1,lighting_profile='studio-v1',**options)
        parallel=self.run_asset(asset,[0],workers=4,lighting_profile='studio-v1',**options)
        for key in ('frames','resolved','depth'):
            np.testing.assert_array_equal(legacy[key],explicit[key])
            np.testing.assert_array_equal(studio[key],parallel[key])
        np.testing.assert_array_equal(legacy['depth'],studio['depth'])
        self.assertEqual(studio['receipt']['lighting_profile'],'studio-v1')
        self.assertEqual(legacy['receipt']['lighting_profile'],'legacy')
        self.assertTrue(studio['receipt']['full_buffer_parity'])
        self.assertNotEqual(legacy['receipt']['frame_sha256'],studio['receipt']['frame_sha256'])
        for name in ('legacy','studio-v1'):
            with self.subTest(name=name):
                self.assertGreater(len(np.unique((legacy if name=='legacy' else studio)['frames'][0].reshape(-1,4),axis=0)),8)

    def test_studio_uses_the_validated_projection_basis(self):
        asset = self.asset(profile='pbr', surface=True, static=True)
        options = dict(projection='perspective', render_profile='pbr', repeats=1,
                       lighting_profile='studio-v1', workers=1)
        camera = dict(eye=[0,0,4], target=[0,0,0], up=[0,1,0],
                      fov_y_degrees=50, near=.1, far=20)
        reference = self.run_asset(asset, [0], camera=camera, **options)
        camera['up'] = [0,1e-11,1]
        actual = self.run_asset(asset, [0], camera=camera, **options)
        for key in ('frames', 'resolved', 'depth'):
            np.testing.assert_array_equal(actual[key], reference[key])

    def test_studio_lighting_rejects_unknown_and_non_pbr_profiles(self):
        asset=self.asset(profile='pbr',surface=True,static=True)
        with self.assertRaisesRegex(ValueError,'MODEL_LIGHTING_PROFILE'):
            self.run_asset(asset,[0],projection='perspective',render_profile='pbr',
                           repeats=1,lighting_profile='invented')
        with self.assertRaisesRegex(ValueError,'MODEL_LIGHTING_PROFILE'):
            self.run_asset(asset,[0],repeats=1,lighting_profile='studio-v1')
        with self.assertRaisesRegex(ValueError,'MODEL_LIGHTING_PROFILE'):
            self.run_asset(asset,[0],projection='perspective',render_profile='pbr',
                           mode='pose',lighting_profile='studio-v1')

    def test_aremdl03_importer_rejects_external_and_transformed_textures(self):
        path=self.root/'unsafe.glb'
        def external(doc,binary):doc['images'][0]['uri']='https://example.invalid/texture.png'
        entry=make_glb(path,surface=True,mutate=external)
        with self.assertRaisesRegex(ValueError,'MODEL_EXTERNAL_IMAGE'):
            load_asset(path,entry,profile='pbr')
        def transform(doc,binary):
            doc['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['extensions']={
                'KHR_texture_transform':{'offset':[.1,.2]}}
        entry=make_glb(path,surface=True,mutate=transform)
        with self.assertRaisesRegex(ValueError,'MODEL_TEXTURE_TRANSFORM'):
            load_asset(path,entry,profile='pbr')

    def test_pbr_single_sided_default_culls_reverse_faces_without_mutating_mesh(self):
        # glTF 2.0 defaults doubleSided to false. This property must affect
        # rasterization, not merely the Python material metadata.
        def unset_double_sided(doc, binary):
            del doc['materials'][0]['doubleSided']
        one = self.asset(profile='pbr', surface=True, static=True,
                         mutate=unset_double_sided)
        self.assertIs(one['material']['double_sided'], False)
        self.assertEqual(one['metadata']['material'], 'gltf-metallic-roughness-pbr-v1')
        front = copy.deepcopy(one)
        back = copy.deepcopy(one)
        back['faces'] = back['faces'][:, [0, 2, 1]].copy()
        double_back = copy.deepcopy(back)
        double_back['material']['double_sided'] = True
        camera = dict(eye=[0, 0, 4], target=[0, 0, 0], up=[0, 1, 0],
                      fov_y_degrees=50, near=.1, far=20)
        params = dict(render_profile='pbr', projection='perspective', camera=camera,
                      repeats=1, workers=2)
        visible = self.run_asset(front, [0], **params)
        culled = self.run_asset(back, [0], **params)
        retained = self.run_asset(double_back, [0], **params)
        for output in (visible, culled, retained):
            self.assertTrue(output['receipt']['full_buffer_parity'])
        self.assertGreater(visible['receipt']['candidate_frame_timings'][0]['projected_triangles'], 0)
        self.assertEqual(culled['receipt']['candidate_frame_timings'][0]['projected_triangles'], 0)
        self.assertGreater(retained['receipt']['candidate_frame_timings'][0]['projected_triangles'], 0)
        self.assertFalse(np.array_equal(visible['frames'][0], culled['frames'][0]))

    def test_diagnostic_profile_still_requires_double_sided_material(self):
        for value in (False, None):
            def single_sided(doc, binary, value=value):
                if value is None:
                    del doc['materials'][0]['doubleSided']
                else:
                    doc['materials'][0]['doubleSided'] = value
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, 'MODEL_MATERIAL_SUBSET'):
                self.asset(profile='diagnostic', mutate=single_sided)

    def test_gltf_single_sided_boolean_only_and_opaque_only(self):
        for value in ('true', 1, None):
            with self.subTest(value=value), self.assertRaisesRegex(ValueError,'MODEL_MATERIAL_SUBSET'):
                self.asset(profile='pbr', surface=True,
                           mutate=lambda d,b: d['materials'][0].update(doubleSided=value))
        with self.assertRaisesRegex(ValueError,'MODEL_MATERIAL_SUBSET'):
            self.asset(profile='pbr', surface=True,
                       mutate=lambda d,b: d['materials'][0].update(alphaMode='BLEND', doubleSided=False))

    def test_inverse_transpose_normal_for_nonuniform_weighted_skin_matrix(self):
        source=self.root/'normal_matrix_probe.cpp';exe=self.root/'normal_matrix_probe'
        source.write_text(r'''#include "model_scene.hpp"
#include <iomanip>
#include <iostream>
int main(){using namespace are::models;Mat a=identity(),b=identity();
a[0]=2;a[1]=.7;a[5]=1;a[10]=.5;b[0]=.5;b[4]=.2;b[5]=3;b[10]=2;
Mat blended{};for(int k=0;k<16;++k)blended[k]=.25*a[k]+.75*b[k];
auto n=normal_vector(blended,V3{.3,.8,.4});std::cout<<std::setprecision(17)<<n[0]<<" "<<n[1]<<" "<<n[2]<<"\n";}
''',encoding='utf-8')
        subprocess.run([compiler(),*FLAGS,'-I',str(NATIVE),str(source),'-o',str(exe)],
                       check=True,capture_output=True,timeout=120)
        actual=np.fromstring(subprocess.check_output([str(exe)],text=True),sep=' ')
        a=np.eye(4);a[0,0]=2;a[0,1]=.7;a[1,1]=1;a[2,2]=.5
        b=np.eye(4);b[0,0]=.5;b[1,0]=.2;b[1,1]=3;b[2,2]=2
        mixed=.25*a+.75*b
        expected=np.linalg.inv(mixed[:3,:3]).T@np.array([.3,.8,.4])
        np.testing.assert_allclose(actual,expected,rtol=1e-13,atol=1e-13)

    def test_uint32_primitive_ids_beyond_65535(self):
        small = self.run_asset(self.asset(static=True),[0],repeats=1)
        large = self.run_asset(self.asset(static=True,repeated_faces=65540),[0],repeats=1)
        self.assertEqual(large['receipt']['triangles'],65540)
        self.assertGreater(large['receipt']['sample_writes'][0],0)
        for key in ('frames','resolved','depth'):
            np.testing.assert_array_equal(small[key],large[key])

    def test_glb_failures_hash_bounds_scene_skin_and_animation(self):
        mutations = [
            lambda d,b: d.update(extensionsRequired=['unsupported']),
            lambda d,b: d['buffers'][0].update(uri='external.bin'),
            lambda d,b: d['accessors'][0].update(byteOffset=999999),
            lambda d,b: d['accessors'][0].update(sparse={}),
            lambda d,b: d['nodes'][1].update(children=[2]),
            lambda d,b: d['scenes'][0].update(nodes=[1]),
            lambda d,b: d['skins'][0].update(joints=[1]*12),
            lambda d,b: d['meshes'][0]['primitives'][0]['attributes'].pop('WEIGHTS_2'),
            lambda d,b: d['animations'][0]['samplers'][0].update(interpolation='CUBICSPLINE'),
            lambda d,b: d['animations'][0]['channels'][0]['target'].update(path='weights'),
            lambda d,b: d['materials'][0].update(alphaMode='BLEND'),
            lambda d,b: d['nodes'][0].update(rotation=[0,0,0,0]),
            lambda d,b: d['meshes'][0]['primitives'][0].update(mode=1),
            lambda d,b: d.update(animations=d['animations']*65),
            lambda d,b: d['animations'][0].update(channels=d['animations'][0]['channels']*14),
        ]
        for mutate in mutations:
            with self.subTest(mutate=mutate):
                with self.assertRaises((ValueError,KeyError)):
                    self.asset(mutate=mutate)
        path = self.root/'hash.glb'; entry = make_glb(path)
        with self.assertRaisesRegex(ValueError,'MODEL_SOURCE_HASH'):
            read_glb(path,'0'*64,entry['bytes'])
        with self.assertRaisesRegex(ValueError,'MODEL_SOURCE_SIZE'):
            read_glb(path,entry['sha256'],entry['bytes']-1)
        raw = bytearray(path.read_bytes()); raw[0]=0; path.write_bytes(raw)
        with self.assertRaisesRegex(ValueError,'MODEL_GLB_HEADER'):
            read_glb(path,hashlib.sha256(raw).hexdigest(),len(raw))
        # Integer normalization is meaningful for exported skin weights.
        d = dict(accessors=[dict(bufferView=0,componentType=5121,count=1,type='VEC4',normalized=True)],
                 bufferViews=[dict(byteLength=4)])
        np.testing.assert_array_equal(accessor(d,b'\x00\x55\xaa\xff',0),np.array([[0,1/3,2/3,1]],dtype='f4'))

    def test_corrupt_actual_native_response_rejected(self):
        a = self.asset(); path = self.root/'receipt.bin'
        write_scene(path,[dict(asset=a,clip=0)],[0],64,16)
        raw = subprocess.run([str(self.exe),str(path),'4','1','combined','render'],capture_output=True,check=True).stdout
        decode_output(raw,4,1,'combined')
        for bad in (b'',raw[:-1],raw+b'x',b'BADMAGIC'+raw[8:]):
            with self.assertRaises(ValueError):decode_output(bad,4,1,'combined')
        w,h,n,nj = struct.unpack_from('<4I',raw,8)
        good = json.loads(raw[24:24+nj])
        for field,value in [('full_buffer_parity',False),('hardware_gpu_submitted',True),('models',0),
                            ('candidate_total_ms',[float('nan')]),('sample_writes',[True]),
                            ('construction_fit_and_serial_reference_ms',-1),('candidate_frame_timings',[])]:
            bad = dict(good,**{field:value}); encoded = json.dumps(bad).encode()
            changed = raw[:8]+struct.pack('<4I',w,h,n,len(encoded))+encoded+raw[24+nj:]
            with self.subTest(field=field),self.assertRaises(ValueError):decode_output(changed,4,1,'combined')
        for field,mutate in (
                ('missing_depth_hash',lambda bad:bad['candidate_frame_hashes'][0].pop('depth_sha256')),
                ('depth_hash_mismatch',lambda bad:bad['candidate_frame_hashes'][0].update(depth_sha256='f'*64)),
                ('missing_texture_counter',lambda bad:bad['candidate_frame_timings'][0].pop('texture_sample_calls'))):
            bad=json.loads(json.dumps(good));mutate(bad);encoded=json.dumps(bad).encode()
            changed=raw[:8]+struct.pack('<4I',w,h,n,len(encoded))+encoded+raw[24+nj:]
            with self.subTest(field=field),self.assertRaises(ValueError):decode_output(changed,4,1,'combined')

    def test_native_rejects_invalid_graph_indices_weights_and_key_times(self):
        a = self.asset()
        changes = [('MODEL_NODE_CYCLE', lambda b: b['nodes'][1].update(parent=1)),
                   ('MODEL_INDEX',lambda b: b['faces'].__setitem__((0,0),99)),
                   ('MODEL_WEIGHT_SUM',lambda b: b['weights'].__setitem__((0,slice(None)),0)),
                   ('MODEL_KEY_TIME',lambda b: b['clips'][0]['channels'][0]['times'].__setitem__(1,0)),
                   ('MODEL_JOINT',lambda b: b['joints'].__setitem__(0,999)),
                   ('MODEL_POSITION',lambda b: b['positions'].__setitem__((0,0),np.nan))]
        for code,change in changes:
            b = copy.deepcopy(a); change(b)
            with self.subTest(code=code),self.assertRaisesRegex(RuntimeError,code):
                self.run_asset(b,[0],mode='pose')
        path = self.root/'request.bin'
        write_scene(path,[dict(asset=a,clip=0)],[0])
        data = path.read_bytes()
        for raw,code in [(data[:-1],'MODEL_TRUNCATED'),(data+b'x','MODEL_TRAILING'),(b'XXXXXXXX'+data[8:],'MODEL_PROTOCOL')]:
            path.write_bytes(raw)
            with self.assertRaisesRegex(RuntimeError,code):run_model(self.exe,path)

    def test_boundary_rejects_invalid_configuration(self):
        a = self.asset(); path = self.root/'request.bin'
        for kwargs in [dict(times=[]),dict(times=[float('nan')]),dict(times=[0],pixels=513),dict(times=[0],tile=1)]:
            with self.assertRaises(ValueError):write_scene(path,[dict(asset=a)],**kwargs)
        for extra in [dict(clip=99),dict(color=[1,2,3]),dict(placement=np.zeros((4,4)))]:
            with self.assertRaises(ValueError):write_scene(path,[dict(asset=a,**extra)],[0])
        for kwargs in [dict(workers=True),dict(repeats=0),dict(timeout=0),dict(policy='unknown'),dict(mode='unknown')]:
            with self.assertRaises(ValueError):run_model(self.exe,path,**kwargs)


if __name__ == '__main__':
    unittest.main()
