// Standalone C++17 model/animation/scene measurement. No Python callbacks.
#include "bio_workrooms.hpp"
#include "model_scene.hpp"
#include <cerrno>
#include <cstdlib>
#include <ctime>
#include <iomanip>
using namespace are::models;
using Clock=std::chrono::steady_clock;
inline double elapsed(Clock::time_point t){return std::chrono::duration<double,std::milli>(Clock::now()-t).count();}
struct FrameTiming {
    double animated_pose_ms=0,static_pose_ms=0,triangle_prepare_ms=0,handoff_ms=0;
    double render_setup_ms=0,rasterization_ms=0,msaa_ms=0,aa_ms=0,scheduler_binning_ms=0,total_ms=0;
    double render_setup_work_ms=0,rasterization_work_ms=0,msaa_work_ms=0,aa_work_ms=0;
    std::uint64_t clipped_input_triangles=0,culled_input_triangles=0;std::size_t projected_triangles=0;
    std::uint64_t sample_writes=0,shaded_samples=0,texture_sample_calls=0;
};
struct FrameHashes {std::string rgba_sha,resolved_sha,depth_sha;};
struct Timing{std::vector<double> total,geometry,render,cpu;std::vector<FrameTiming> frames;};

inline std::uint64_t splitmix64(std::uint64_t& x){
    std::uint64_t z=(x+=0x9e3779b97f4a7c15ULL);
    z=(z^(z>>30))*0xbf58476d1ce4e5b9ULL;
    z=(z^(z>>27))*0x94d049bb133111ebULL;
    return z^(z>>31);
}
inline std::vector<std::size_t> per_phase_order(std::uint64_t seed,unsigned round_index,std::size_t count){
    std::vector<std::size_t> order(count);
    for(std::size_t i=0;i<count;++i)order[i]=i;
    std::uint64_t state=seed^(std::uint64_t(round_index+1)*0x9e3779b97f4a7c15ULL);
    for(std::size_t j=count-1;j>0;--j){
        const std::size_t k=std::size_t(splitmix64(state)%std::uint64_t(j+1));
        std::swap(order[j],order[k]);
    }
    return order;
}
inline std::uint64_t parse_seed(const char* text){
    need(text!=nullptr&&text[0]!='\0',"MODEL_SEED");
    for(const char* p=text;*p;++p)need(*p>='0'&&*p<='9',"MODEL_SEED");
    errno=0;char* end=nullptr;
    const unsigned long long parsed=std::strtoull(text,&end,10);
    need(errno==0&&end!=text&&*end=='\0',"MODEL_SEED");
    return std::uint64_t(parsed);
}
inline std::vector<are::rooms::BioPolicy> parse_policies(const char* text){
    need(text!=nullptr&&text[0]!='\0',"MODEL_COMPARE_POLICIES");
    std::vector<are::rooms::BioPolicy> out;
    std::string raw(text);
    std::size_t pos=0;
    for(;;){
        const auto comma=raw.find(',',pos);
        const auto token=raw.substr(pos,comma==std::string::npos?std::string::npos:comma-pos);
        need(!token.empty(),"MODEL_COMPARE_POLICIES");
        const auto pol=are::rooms::bio_policy(token);
        for(const auto& existing:out)need(std::string(existing.name)!=pol.name,"MODEL_COMPARE_POLICIES");
        out.push_back(pol);
        if(comma==std::string::npos)break;
        pos=comma+1;
    }
    need(out.size()>=2&&out.size()<=12,"MODEL_COMPARE_POLICIES");
    return out;
}
inline std::string sha256_hex(const std::uint8_t* data,std::size_t len){
    static constexpr std::uint32_t k[64]={
        0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
        0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
        0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
        0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
        0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
        0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
        0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
        0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffau,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
    };
    auto rotr=[](std::uint32_t x,unsigned n){return (x>>n)|(x<<(32-n));};
    std::uint32_t h[8]={0x6a09e667u,0xbb67ae85u,0x3c6ef372u,0xa54ff53au,0x510e527fu,0x9b05688cu,0x1f83d9abu,0x5be0cd19u};
    auto compress=[&](const std::uint8_t block[64]){
        std::uint32_t w[64];
        for(int i=0;i<16;++i)w[i]=(std::uint32_t(block[i*4])<<24)|(std::uint32_t(block[i*4+1])<<16)|(std::uint32_t(block[i*4+2])<<8)|std::uint32_t(block[i*4+3]);
        for(int i=16;i<64;++i){
            const std::uint32_t s0=rotr(w[i-15],7)^rotr(w[i-15],18)^(w[i-15]>>3);
            const std::uint32_t s1=rotr(w[i-2],17)^rotr(w[i-2],19)^(w[i-2]>>10);
            w[i]=w[i-16]+s0+w[i-7]+s1;
        }
        std::uint32_t a=h[0],b=h[1],c=h[2],d=h[3],e=h[4],f=h[5],g=h[6],hh=h[7];
        for(int i=0;i<64;++i){
            const std::uint32_t S1=rotr(e,6)^rotr(e,11)^rotr(e,25);
            const std::uint32_t ch=(e&f)^((~e)&g);
            const std::uint32_t temp1=hh+S1+ch+k[i]+w[i];
            const std::uint32_t S0=rotr(a,2)^rotr(a,13)^rotr(a,22);
            const std::uint32_t maj=(a&b)^(a&c)^(b&c);
            const std::uint32_t temp2=S0+maj;
            hh=g;g=f;f=e;e=d+temp1;d=c;c=b;b=a;a=temp1+temp2;
        }
        h[0]+=a;h[1]+=b;h[2]+=c;h[3]+=d;h[4]+=e;h[5]+=f;h[6]+=g;h[7]+=hh;
    };
    std::size_t off=0;
    while(off+64<=len){compress(data+off);off+=64;}
    std::uint8_t tail[128]{};
    const std::size_t rem=len-off;
    if(rem)std::memcpy(tail,data+off,rem);
    tail[rem]=0x80;
    const std::size_t total_blocks=(rem+9<=64)?1:2;
    const std::uint64_t bit_len=std::uint64_t(len)*8ULL;
    for(int i=0;i<8;++i)tail[total_blocks*64-1-i]=std::uint8_t((bit_len>>(8*i))&0xffu);
    compress(tail);
    if(total_blocks==2)compress(tail+64);
    static constexpr char hex[]="0123456789abcdef";
    std::string out(64,'0');
    for(int i=0;i<8;++i)for(int j=0;j<8;++j)out[i*8+j]=hex[(h[i]>>(28-j*4))&0xfu];
    return out;
}

int main(int argc,char**argv){try{
    are::rooms::wire::binary_mode();are::require_environment();
    need(argc==6||argc==7||argc==8,"USAGE: model input workers repeats policy render|pose [legacy|studio-v1] | model input workers repeats policies compare legacy|studio-v1 seed");
    const auto workers=are::rooms::wire::bounded(argv[2],1,8),repeats=are::rooms::wire::bounded(argv[3],1,30);
    const std::string mode=argv[5];need(mode=="render"||mode=="pose"||mode=="compare","MODEL_MODE");
    const bool compare_mode=(mode=="compare");
    need((!compare_mode&&(argc==6||argc==7))||(compare_mode&&argc==8),"USAGE: model input workers repeats policy ...");
    const std::string lighting_profile=argc>=7?argv[6]:"legacy";
    need(lighting_profile=="legacy"||lighting_profile=="studio-v1","MODEL_LIGHTING_PROFILE");
    const auto start=Clock::now();Scene scene(argv[1],workers);
    need(lighting_profile=="legacy"||(scene.pbr&&mode!="pose"),"MODEL_LIGHTING_PROFILE");
    if(lighting_profile=="studio-v1"){
        const auto to_surface=[](const V3& v){return are::rooms::SurfaceV3{float(v[0]),float(v[1]),float(v[2])};};
        const auto basis=projection::make_projector(scene.camera,double(scene.config.width)/scene.config.height);
        scene.lighting=are::rooms::surface_studio_lighting(to_surface(basis.eye),to_surface(basis.right),
            to_surface(basis.up),are::rooms::surface_mul(to_surface(basis.forward),-1.0f));
    }
    if(mode=="pose"){
        (void)are::rooms::bio_policy(argv[4]);
        need(scene.vertices*scene.times.size()<=16000000,"MODEL_POSE_OUTPUT_BUDGET");std::cout.write("AREPOSE1",8);
        are::rooms::wire::write32(unsigned(scene.times.size()));are::rooms::wire::write32(unsigned(scene.models.size()));
        for(double t:scene.times)for(auto&m:scene.models){m.raw_pose(t);are::rooms::wire::write32(unsigned(m.posed.size()));
            std::cout.write(reinterpret_cast<const char*>(m.posed.data()),m.posed.size()*sizeof(V3));}
        need(bool(std::cout),"MODEL_OUTPUT");return 0;
    }

    auto emit_common_meta=[&](std::ostringstream& out){
        out<<",\"projection\":\""<<(scene.perspective?"perspective":"orthographic")<<"\",\"camera_eye\":["<<scene.camera.eye[0]<<','<<scene.camera.eye[1]<<','<<scene.camera.eye[2]
           <<"],\"camera_target\":["<<scene.camera.target[0]<<','<<scene.camera.target[1]<<','<<scene.camera.target[2]
           <<"],\"camera_up\":["<<scene.camera.up[0]<<','<<scene.camera.up[1]<<','<<scene.camera.up[2]
           <<"],\"fov_y_degrees\":"<<scene.camera.fov_y_degrees<<",\"near_plane\":"<<scene.camera.near_plane<<",\"far_plane\":"<<scene.camera.far_plane
           <<",\"triangles\":"<<scene.source_triangles<<",\"vertices\":"<<scene.vertices<<",\"models\":"<<scene.models.size()<<",\"materials\":"<<scene.materials.size()<<",\"textures\":"<<scene.textures.size()
           <<",\"material_model\":\"gltf-metallic-roughness-cook-torrance-ggx-v1\",\"color_pipeline\":\"linear-msaa>exposure>reinhard>srgb>fxaa-srgb\"";
    };
    auto append_timing_arrays=[&](std::ostringstream& out,const char*prefix,const Timing& t){
        for(const auto& kv:std::array<std::pair<const char*,const std::vector<double>*>,4>{{{"total_ms",&t.total},{"geometry_ms",&t.geometry},{"render_ms",&t.render},{"cpu_ms",&t.cpu}}}){
            out<<",\""<<prefix<<kv.first<<"\":";are::rooms::wire::values(out,*kv.second);}
    };
    auto append_detailed_frames=[&](std::ostringstream& out,const char*name,const Timing& t){
        out<<",\""<<name<<"\":[";
        for(std::size_t i=0;i<t.frames.size();++i){if(i)out<<',';const auto& f=t.frames[i];
            out<<"{\"frame\":"<<i<<",\"animated_pose_ms\":"<<f.animated_pose_ms<<",\"static_pose_ms\":"<<f.static_pose_ms
               <<",\"triangle_prepare_ms\":"<<f.triangle_prepare_ms<<",\"handoff_ms\":"<<f.handoff_ms
               <<",\"render_setup_ms\":"<<f.render_setup_ms<<",\"rasterization_ms\":"<<f.rasterization_ms
               <<",\"msaa_ms\":"<<f.msaa_ms<<",\"aa_ms\":"<<f.aa_ms
               <<",\"render_setup_worker_work_ms\":"<<f.render_setup_work_ms<<",\"rasterization_worker_work_ms\":"<<f.rasterization_work_ms
               <<",\"msaa_worker_work_ms\":"<<f.msaa_work_ms<<",\"aa_worker_work_ms\":"<<f.aa_work_ms
               <<",\"scheduler_binning_ms\":"<<f.scheduler_binning_ms<<",\"frame_total_ms\":"<<f.total_ms
               <<",\"projected_triangles\":"<<f.projected_triangles<<",\"clipped_input_triangles\":"<<f.clipped_input_triangles
               <<",\"culled_input_triangles\":"<<f.culled_input_triangles
               <<",\"sample_writes\":"<<f.sample_writes<<",\"shaded_samples\":"<<f.shaded_samples
               <<",\"texture_sample_calls\":"<<f.texture_sample_calls<<"}";
        }out<<']';
    };

    if(compare_mode){
        const auto policies=parse_policies(argv[4]);
        const auto seed=parse_seed(argv[7]);
        scene.fit();scene.frame(scene.times[0]);
        std::unique_ptr<are::rooms::Pipeline> reference;
        std::vector<std::unique_ptr<are::rooms::BioPipeline>> candidates;
        candidates.reserve(policies.size());
        if(scene.pbr){
            reference=std::make_unique<are::rooms::Pipeline>(scene.config,scene.surface_triangles,1,scene.materials,scene.textures,scene.lighting,are::rooms::Admission::model_probe);
            for(const auto& pol:policies)
                candidates.push_back(std::make_unique<are::rooms::BioPipeline>(scene.config,scene.surface_triangles,workers,pol,scene.materials,scene.textures,scene.lighting,are::rooms::Admission::model_probe));
        }else{
            reference=std::make_unique<are::rooms::Pipeline>(scene.config,scene.triangles,1,are::rooms::Admission::model_probe);
            for(const auto& pol:policies)
                candidates.push_back(std::make_unique<are::rooms::BioPipeline>(scene.config,scene.triangles,workers,pol,are::rooms::Admission::model_probe));
        }
        reference->execute();
        const auto ref_rgba=reference->rgba(),ref_resolved=reference->resolved();const auto ref_depth=reference->depth();
        const auto construction_ms=elapsed(start);
        for(unsigned w=0;w<3;++w){
            for(std::size_t k=0;k<candidates.size();++k){
                const std::size_t idx=(k+w)%candidates.size();
                candidates[idx]->execute();
                need(candidates[idx]->rgba()==ref_rgba&&candidates[idx]->resolved()==ref_resolved&&
                     std::memcmp(candidates[idx]->depth().data(),ref_depth.data(),ref_depth.size()*4)==0,"MODEL_SERIAL_REFERENCE");
            }
        }
        std::vector<Timing> timings(policies.size());
        struct FrameHashes{std::string rgba_sha,resolved_sha,depth_sha;};
        std::vector<std::vector<FrameHashes>> frame_hashes(policies.size(),std::vector<FrameHashes>(repeats));
        std::vector<std::vector<std::size_t>> round_orders;round_orders.reserve(repeats);
        std::vector<std::vector<std::uint8_t>> frames;frames.reserve(repeats);
        std::vector<std::uint64_t> writes;writes.reserve(repeats);
        auto run_bio=[&](std::size_t idx,double time){
            auto& renderer=*candidates[idx];auto& timing=timings[idx];
            const auto cpu=std::clock();const auto t=Clock::now();FrameProfile profile;FrameTiming detail;
            scene.frame(time,&profile);detail.animated_pose_ms=profile.animated_pose_ms;
            detail.static_pose_ms=profile.static_pose_ms;detail.triangle_prepare_ms=profile.triangle_prepare_ms;
            detail.clipped_input_triangles=profile.clipped_input_triangles;
            detail.culled_input_triangles=profile.culled_input_triangles;detail.projected_triangles=profile.projected_triangles;
            const auto g=elapsed(t);const auto handoff=Clock::now();
            if(scene.pbr)renderer.update_scene(scene.surface_triangles);else renderer.update_scene(scene.triangles);
            detail.handoff_ms=elapsed(handoff);renderer.execute();detail.total_ms=elapsed(t);
            detail.render_setup_ms=renderer.waves()[0].milliseconds;
            detail.rasterization_ms=renderer.waves()[1].milliseconds;
            detail.sample_writes=renderer.waves()[1].samples;
            detail.shaded_samples=renderer.waves()[1].shaded_samples;
            detail.texture_sample_calls=renderer.waves()[1].texture_sample_calls;
            detail.msaa_ms=renderer.waves()[2].milliseconds;detail.aa_ms=renderer.waves()[3].milliseconds;
            const auto work=renderer.stage_work_ms();detail.render_setup_work_ms=work[0];detail.rasterization_work_ms=work[1];
            detail.msaa_work_ms=work[2];detail.aa_work_ms=work[3];
            detail.scheduler_binning_ms=renderer.binning_ms();
            timing.total.push_back(detail.total_ms);timing.geometry.push_back(g);
            timing.render.push_back(detail.total_ms-g);
            timing.cpu.push_back(1000.0*double(std::clock()-cpu)/CLOCKS_PER_SEC);timing.frames.push_back(detail);
        };
        for(unsigned i=0;i<repeats;++i){
            const auto time=scene.times[i%scene.times.size()];
            auto order=per_phase_order(seed,i,policies.size());
            for(const auto idx:order)run_bio(idx,time);
            const auto anchor=order[0];
            for(std::size_t pos=1;pos<order.size();++pos){
                const auto idx=order[pos];
                are::rooms::wire::same(*candidates[anchor],*candidates[idx]);
                const auto& fa=timings[anchor].frames.back();
                const auto& fb=timings[idx].frames.back();
                need(fa.projected_triangles==fb.projected_triangles&&
                     fa.clipped_input_triangles==fb.clipped_input_triangles&&
                     fa.culled_input_triangles==fb.culled_input_triangles,"MODEL_OUTPUT_PROJECTION_PARITY");
            }
            for(const auto idx:order){
                const auto& c=*candidates[idx];
                frame_hashes[idx][i]={
                    sha256_hex(c.rgba().data(),c.rgba().size()),
                    sha256_hex(c.resolved().data(),c.resolved().size()),
                    sha256_hex(reinterpret_cast<const std::uint8_t*>(c.depth().data()),c.depth().size()*sizeof(float))
                };
                need(frame_hashes[idx][i].rgba_sha==frame_hashes[anchor][i].rgba_sha&&
                     frame_hashes[idx][i].resolved_sha==frame_hashes[anchor][i].resolved_sha&&
                     frame_hashes[idx][i].depth_sha==frame_hashes[anchor][i].depth_sha,"MODEL_HASH_PARITY");
            }
            frames.push_back(candidates[anchor]->rgba());
            writes.push_back(candidates[anchor]->waves()[1].samples);
            round_orders.push_back(std::move(order));
        }
        std::ostringstream out;out<<std::setprecision(17)<<"{\"protocol\":\"are.model-probe.ab-receipt.v1\""
            <<",\"render_profile\":\""<<(scene.pbr?"pbr":"diagnostic")
            <<"\",\"lighting_profile\":\""<<lighting_profile
            <<"\",\"python_in_runtime\":false,\"hardware_gpu_submitted\":false,\"intra_process\":true"
            <<",\"full_buffer_parity\":true,\"serial_reference_warmup\":true,\"warmups\":3,\"workers\":"<<workers
            <<",\"repeats\":"<<repeats<<",\"seed\":"<<seed<<",\"randomization\":\"splitmix64-fisher-yates-per-phase\""
            <<",\"construction_fit_and_serial_reference_ms\":"<<construction_ms
            <<",\"stage_timing_clock\":\"steady_clock\""
            <<",\"stage_timing_semantics\":\"per-frame wall intervals; scheduler stage durations include scheduling and synchronization; bio frontier rasterization_ms, msaa_ms, and aa_ms report the same overlapping shared frontier interval and must not be summed\"";
        emit_common_meta(out);
        out<<",\"policies\":[";
        for(std::size_t p=0;p<policies.size();++p){if(p)out<<',';const auto& pol=policies[p];
            out<<"{\"name\":\""<<pol.name<<"\",\"locality\":"<<(pol.locality?"true":"false")
               <<",\"reuse\":"<<(pol.reuse?"true":"false")<<",\"frontier\":"<<(pol.frontier?"true":"false")
               <<",\"checkpoints\":"<<(pol.checkpoints?"true":"false")
               <<",\"spatial_references\":"<<candidates[p]->spatial_references()<<"}";
        }out<<"],\"round_orders\":[";
        for(std::size_t i=0;i<round_orders.size();++i){if(i)out<<',';out<<'[';
            for(std::size_t j=0;j<round_orders[i].size();++j){if(j)out<<',';out<<'"'<<policies[round_orders[i][j]].name<<'"';}
            out<<']';
        }out<<"],\"variants\":{";
        for(std::size_t p=0;p<policies.size();++p){if(p)out<<',';
            out<<'"'<<policies[p].name<<"\":{\"frame_count\":"<<repeats;
            append_timing_arrays(out,"",timings[p]);
            append_detailed_frames(out,"frame_timings",timings[p]);
            out<<",\"frame_hashes\":[";
            for(unsigned i=0;i<repeats;++i){if(i)out<<',';const auto& fh=frame_hashes[p][i];
                out<<"{\"frame\":"<<i<<",\"rgba_sha256\":\""<<fh.rgba_sha
                   <<"\",\"resolved_sha256\":\""<<fh.resolved_sha
                   <<"\",\"depth_sha256\":\""<<fh.depth_sha<<"\",\"full_buffer_parity\":true}";
            }out<<"]}";
        }out<<"},\"sample_writes\":[";for(unsigned i=0;i<writes.size();++i){if(i)out<<',';out<<writes[i];}out<<"]}";
        const auto json=out.str();std::cout.write("ARECMP01",8);
        are::rooms::wire::write32(scene.config.width);are::rooms::wire::write32(scene.config.height);
        are::rooms::wire::write32(unsigned(frames.size()));are::rooms::wire::write32(unsigned(json.size()));
        std::cout.write(json.data(),json.size());
        for(const auto& f:frames)std::cout.write(reinterpret_cast<const char*>(f.data()),f.size());
        const auto& last_anchor=*candidates[round_orders.back()[0]];
        std::cout.write(reinterpret_cast<const char*>(last_anchor.resolved().data()),last_anchor.resolved().size());
        for(auto z:last_anchor.depth())are::rooms::wire::write32(are::bits(z));
        need(bool(std::cout),"MODEL_OUTPUT");return 0;
    }

    const auto policy=are::rooms::bio_policy(argv[4]);
    scene.fit();scene.frame(scene.times[0]);
    std::vector<std::uint8_t> ref_rgba,ref_resolved;std::vector<float> ref_depth;
    std::unique_ptr<are::rooms::Pipeline> reference,baseline;
    std::unique_ptr<are::rooms::BioPipeline> candidate;
    if(scene.pbr){
        reference=std::make_unique<are::rooms::Pipeline>(scene.config,scene.surface_triangles,1,scene.materials,scene.textures,scene.lighting,are::rooms::Admission::model_probe);
        baseline=std::make_unique<are::rooms::Pipeline>(scene.config,scene.surface_triangles,workers,scene.materials,scene.textures,scene.lighting,are::rooms::Admission::model_probe);
        candidate=std::make_unique<are::rooms::BioPipeline>(scene.config,scene.surface_triangles,workers,policy,scene.materials,scene.textures,scene.lighting,are::rooms::Admission::model_probe);
    }else{
        reference=std::make_unique<are::rooms::Pipeline>(scene.config,scene.triangles,1,are::rooms::Admission::model_probe);
        baseline=std::make_unique<are::rooms::Pipeline>(scene.config,scene.triangles,workers,are::rooms::Admission::model_probe);
        candidate=std::make_unique<are::rooms::BioPipeline>(scene.config,scene.triangles,workers,policy,are::rooms::Admission::model_probe);
    }
    reference->execute();ref_rgba=reference->rgba();ref_resolved=reference->resolved();ref_depth=reference->depth();
    const auto construction_ms=elapsed(start);
    for(int w=0;w<3;++w){baseline->execute();candidate->execute();are::rooms::wire::same(*baseline,*candidate);
        need(baseline->rgba()==ref_rgba&&baseline->resolved()==ref_resolved&&std::memcmp(baseline->depth().data(),ref_depth.data(),ref_depth.size()*4)==0,"MODEL_SERIAL_REFERENCE");}
    Timing b,c;std::vector<std::vector<std::uint8_t>> frames;std::vector<std::uint64_t> writes;
    std::vector<FrameHashes> baseline_hashes,candidate_hashes;
    auto hash_frame=[](const auto& renderer){return FrameHashes{
        sha256_hex(renderer.rgba().data(),renderer.rgba().size()),
        sha256_hex(renderer.resolved().data(),renderer.resolved().size()),
        sha256_hex(reinterpret_cast<const std::uint8_t*>(renderer.depth().data()),renderer.depth().size()*sizeof(float))};};
    auto run=[&](auto& renderer,Timing& timing,double time,bool bio_scheduler){
        const auto cpu=std::clock();const auto t=Clock::now();FrameProfile profile;FrameTiming detail;
        scene.frame(time,&profile);detail.animated_pose_ms=profile.animated_pose_ms;
        detail.static_pose_ms=profile.static_pose_ms;detail.triangle_prepare_ms=profile.triangle_prepare_ms;
        detail.clipped_input_triangles=profile.clipped_input_triangles;
        detail.culled_input_triangles=profile.culled_input_triangles;detail.projected_triangles=profile.projected_triangles;
        const auto g=elapsed(t);const auto handoff=Clock::now();
        if(scene.pbr)renderer.update_scene(scene.surface_triangles);else renderer.update_scene(scene.triangles);
        detail.handoff_ms=elapsed(handoff);renderer.execute();detail.total_ms=elapsed(t);
        detail.render_setup_ms=renderer.waves()[0].milliseconds;
        detail.rasterization_ms=renderer.waves()[1].milliseconds;
        detail.sample_writes=renderer.waves()[1].samples;
        detail.shaded_samples=renderer.waves()[1].shaded_samples;
        detail.texture_sample_calls=renderer.waves()[1].texture_sample_calls;
        detail.msaa_ms=renderer.waves()[2].milliseconds;detail.aa_ms=renderer.waves()[3].milliseconds;
        const auto work=renderer.stage_work_ms();detail.render_setup_work_ms=work[0];detail.rasterization_work_ms=work[1];
        detail.msaa_work_ms=work[2];detail.aa_work_ms=work[3];
        detail.scheduler_binning_ms=bio_scheduler?candidate->binning_ms():0;
        timing.total.push_back(detail.total_ms);timing.geometry.push_back(g);
        timing.render.push_back(detail.total_ms-g);
        timing.cpu.push_back(1000.0*double(std::clock()-cpu)/CLOCKS_PER_SEC);timing.frames.push_back(detail);
    };
    for(unsigned i=0;i<repeats;++i){const auto time=scene.times[i%scene.times.size()];
        if(i%2==0){run(*baseline,b,time,false);run(*candidate,c,time,true);}
        else{run(*candidate,c,time,true);run(*baseline,b,time,false);}
        are::rooms::wire::same(*baseline,*candidate);
        const auto bh=hash_frame(*baseline),ch=hash_frame(*candidate);
        need(bh.rgba_sha==ch.rgba_sha&&bh.resolved_sha==ch.resolved_sha&&bh.depth_sha==ch.depth_sha,"MODEL_HASH_PARITY");
        baseline_hashes.push_back(bh);candidate_hashes.push_back(ch);
        frames.push_back(candidate->rgba());writes.push_back(candidate->waves()[1].samples);
    }
    std::ostringstream out;out<<std::setprecision(17)<<"{\"protocol\":\""<<(scene.pbr?"are.model-probe.receipt.v2":"are.model-probe.receipt.v1")
        <<"\",\"render_profile\":\""<<(scene.pbr?"pbr":"diagnostic")
        <<"\",\"lighting_profile\":\""<<lighting_profile
        <<"\",\"python_in_runtime\":false,\"hardware_gpu_submitted\":false,\"full_buffer_parity\":true,\"serial_reference_first_frame\":true,\"warmups\":3,\"workers\":"<<workers;
    emit_common_meta(out);
    out<<",\"policy\":\""<<policy.name<<"\",\"construction_fit_and_serial_reference_ms\":"<<construction_ms<<",\"spatial_references\":"<<candidate->spatial_references()
       <<",\"stage_timing_clock\":\"steady_clock\",\"stage_timing_semantics\":\"per-frame wall intervals; scheduler stage durations include scheduling and synchronization; bio frontier rasterization_ms, msaa_ms, and aa_ms report the same overlapping shared frontier interval and must not be summed\"";
    append_timing_arrays(out,"baseline_",b);append_timing_arrays(out,"candidate_",c);
    append_detailed_frames(out,"baseline_frame_timings",b);append_detailed_frames(out,"candidate_frame_timings",c);
    out<<",\"sample_writes\":[";for(unsigned i=0;i<writes.size();++i){if(i)out<<',';out<<writes[i];}out<<']';
    auto emit_hashes=[&](const char*name,const std::vector<FrameHashes>& hashes){out<<",\""<<name<<"\":[";
        for(std::size_t i=0;i<hashes.size();++i){if(i)out<<',';const auto& h=hashes[i];
            out<<"{\"frame\":"<<i<<",\"rgba_sha256\":\""<<h.rgba_sha
               <<"\",\"resolved_sha256\":\""<<h.resolved_sha<<"\",\"depth_sha256\":\""<<h.depth_sha
               <<"\",\"full_buffer_parity\":true}";}out<<']';};
    emit_hashes("baseline_frame_hashes",baseline_hashes);emit_hashes("candidate_frame_hashes",candidate_hashes);out<<"}";
    const auto json=out.str();std::cout.write("AREMOUT1",8);are::rooms::wire::write32(scene.config.width);are::rooms::wire::write32(scene.config.height);are::rooms::wire::write32(unsigned(frames.size()));
    are::rooms::wire::write32(unsigned(json.size()));std::cout.write(json.data(),json.size());for(const auto& f:frames)std::cout.write(reinterpret_cast<const char*>(f.data()),f.size());
    std::cout.write(reinterpret_cast<const char*>(candidate->resolved().data()),candidate->resolved().size());for(auto z:candidate->depth())are::rooms::wire::write32(are::bits(z));
    need(bool(std::cout),"MODEL_OUTPUT");return 0;
}catch(const std::exception&e){std::cerr<<"NATIVE_REJECTED:"<<e.what()<<'\n';return 2;}}
