#!/usr/bin/env python3
"""Internal WorldForge QA aggregate comparison admission. NOT a learner writer or exporter.

No SQLite, render jobs, network, customer telemetry, asset files or training.
Production entry point requires exact root-reviewed admission + own-asset allowlist
hashes and authentic native evidence files. Source/provenance checks are hash
binding, not cryptographic proof that a reviewed statement is true.
"""
from __future__ import annotations
import argparse, hashlib, json, math, os, re, stat, tempfile
from pathlib import Path
from contextlib import contextmanager

SCHEMA="are.worldforge.qa-comparison.v1"
TEST_SCHEMA="are.worldforge.qa-validation-test.v1"
MAX_BYTES=8*1024*1024
MAX_INPUT_ASSETS=100000
HASH=re.compile(r"[0-9a-f]{64}\Z")
REV=re.compile(r"[0-9a-f]{40}\Z")
VERSION=re.compile(r"[0-9]{4}\.[0-9]+\.[0-9]+[abfp][0-9]+\Z")
TASKS={"terrain-seam","placement-budget","scene-layout","reference-diagnostics","intentional-gap-bridge"}
OUTCOMES={"accepted-static-qa","rejected","needs-review"}

class Refusal(ValueError): pass
def require(ok, message):
    if not ok: raise Refusal(message)
def exact(d, fields, label):
    require(isinstance(d, dict) and set(d)==set(fields), f"{label}: unexpected/missing fields")
    return d
def digest(b):return hashlib.sha256(b).hexdigest()
def sha(v,label):
    require(isinstance(v,str) and HASH.fullmatch(v) is not None,f"{label}: invalid SHA-256")
    return v
def revision(v,label):
    require(isinstance(v,str) and REV.fullmatch(v) is not None,f"{label}: invalid source revision")
    return v
def integer(v,lo,hi,label):
    require(type(v) is int and lo<=v<=hi,f"{label}: integer out of range")
    return v
def finite(v,lo,hi,label):
    require(type(v) in (int,float) and lo<=v<=hi and math.isfinite(v),f"{label}: number out of range")
    return float(v)
def boolean(v,label):
    require(type(v) is bool,f"{label}: expected Boolean")
    return v
def enum(v,options,label):
    require(isinstance(v,str) and v in options,f"{label}: unrecognized enum")
    return v
def canonical(d):return (json.dumps(d,sort_keys=True,separators=(",",":"),allow_nan=False)+"\n").encode("utf-8")
def parse(raw):
    require(isinstance(raw,bytes) and 0<len(raw)<=MAX_BYTES,"JSON byte budget")
    def pairs(xs):
        d={}
        for k,v in xs:
            require(k not in d,"duplicate JSON key");d[k]=v
        return d
    def constant(_):raise Refusal("nonfinite JSON number")
    try:
        return json.loads(raw.decode("utf-8","strict"),object_pairs_hook=pairs,parse_constant=constant)
    except Refusal:raise
    except (UnicodeError,ValueError,RecursionError) as e:
        raise Refusal("invalid JSON encoding/structure") from e
# Windows has no O_NOFOLLOW. Do not silently drop link/identity checks there:
# reject reparse points (including junctions), verify the opened descriptor
# against the original lstat before reading, and repeat after bounded reading.
_NOFOLLOW=getattr(os,"O_NOFOLLOW",0)
_REPARSE=getattr(stat,"FILE_ATTRIBUTE_REPARSE_POINT",0x400)

def _unlinked(st):
    return not stat.S_ISLNK(st.st_mode) and not (getattr(st,"st_file_attributes",0)&_REPARSE)

def _file_identity(st):
    require(_unlinked(st) and stat.S_ISREG(st.st_mode) and st.st_ino>0,"regular identifiable nonlinked input required")
    return (st.st_dev,st.st_ino,st.st_size,st.st_mtime_ns,st.st_ctime_ns,
            getattr(st,"st_birthtime_ns",None))

def _same_file_across_views(by_path,by_fd,*,windows):
    # CPython >=3.12 on Windows may report birthtime as lstat().st_ctime
    # but FILE_BASIC_INFO.ChangeTime as fstat().st_ctime. See CPython
    # win32_xstat and _Py_attribute_data_to_stat, issue #157671.
    # Require the same device, inode, size, mtime and birthtime before
    # reading, without comparing incompatible ctime meanings. Both complete
    # views (including their own ctime) must remain unchanged after reading.
    if windows and by_path[5] is not None and by_fd[5] is not None:
        return by_path[:4]==by_fd[:4] and by_path[5]==by_fd[5]
    return by_path==by_fd

def _canonical_file(path):
    identity=_file_identity(path.lstat())
    require(path.resolve(strict=True)==path,"linked input path refused")
    parents=[]
    for parent in path.parents:
        st=parent.lstat()
        require(_unlinked(st) and stat.S_ISDIR(st.st_mode) and st.st_ino>0,"linked/unidentifiable input parent refused")
        parents.append((st.st_dev,st.st_ino))
    require(_file_identity(path.lstat())==identity,"input changed during canonical path check")
    return identity,tuple(parents)

@contextmanager
def _open_verified_file(path,max_bytes):
    path=Path(path).absolute()
    fd=None
    try:
        before,parents=_canonical_file(path)
        require(0<before[2]<=max_bytes,"regular bounded input file required")
        # NONBLOCK prevents a swapped FIFO from indefinitely blocking the POSIX
        # open; O_BINARY avoids translation on Windows. The descriptor must be
        # a regular file with the same identity before any content is read.
        fd=os.open(path,os.O_RDONLY|_NOFOLLOW|getattr(os,"O_BINARY",0)|getattr(os,"O_NONBLOCK",0))
        fd_before=_file_identity(os.fstat(fd))
        require(_same_file_across_views(before,fd_before,windows=os.name=="nt")
            and _canonical_file(path)==(before,parents),"input changed before reading")
        with os.fdopen(fd,"rb",closefd=False) as stream:
            yield stream,before[2]
        require(_file_identity(os.fstat(fd))==fd_before and _canonical_file(path)==(before,parents),
            "input changed while reading")
    except (OSError,RuntimeError) as error:
        raise Refusal("input unavailable or changed during verified read") from error
    finally:
        if fd is not None:os.close(fd)

def read_file(path):
    with _open_verified_file(path,MAX_BYTES) as (stream,size):
        raw=stream.read(MAX_BYTES+1)
        require(len(raw)==size,"input changed while reading")
    return raw

def allowlist(raw,pin):
    require(digest(raw)==sha(pin,"reviewed allowlist pin"),"allowlist SHA mismatch")
    d=exact(parse(raw),("schema","purpose","ownerApprovalEvidenceSha256","entries"),"allowlist")
    require(d["schema"]=="are.worldforge.owned-inputs.v1" and d["purpose"]=="internal-aggregate-qa-only","allowlist purpose/schema")
    sha(d["ownerApprovalEvidenceSha256"],"owner rights evidence")
    entries=d["entries"];require(isinstance(entries,list) and 1<=len(entries)<=MAX_INPUT_ASSETS,"allowlist entry budget")
    admitted=set()
    for entry in entries:
        x=exact(entry,("assetSha256","provenanceEvidenceSha256","rightsBasis","aggregateQaPermitted"),"asset allowlist entry")
        identifier=sha(x["assetSha256"],"asset content")
        sha(x["provenanceEvidenceSha256"],"asset provenance proof")
        enum(x["rightsBasis"],{"owner-created-original","owner-created-procedural"},"rights basis")
        require(x["aggregateQaPermitted"] is True,"asset not approved for aggregate QA")
        require(identifier not in admitted,"duplicate content digest in allowlist")
        admitted.add(identifier)
    return admitted,d["ownerApprovalEvidenceSha256"]

def inventory(raw,allowed):
    d=exact(parse(raw),("schema","sourceRevision","sourceManifestSha256","completeDependencyInventorySha256",
        "complete","origin","customerDataExcluded","thirdPartyAssetsExcluded","assetDigests"),"inventory")
    require(d["schema"]=="are.worldforge.owned-inventory.v1" and d["origin"]=="owner-internal","inventory origin/schema")
    require(d["complete"] is True and d["customerDataExcluded"] is True and d["thirdPartyAssetsExcluded"] is True,
            "incomplete or non-owner inventory")
    revision(d["sourceRevision"],"inventory revision")
    sha(d["sourceManifestSha256"],"source manifest")
    sha(d["completeDependencyInventorySha256"],"complete dependency inventory evidence")
    assets=d["assetDigests"];require(isinstance(assets,list) and 1<=len(assets)<=MAX_INPUT_ASSETS,"inventory asset budget")
    seen=set()
    for asset in assets:
        asset=sha(asset,"inventory asset content")
        require(asset not in seen,"duplicate inventory digest")
        require(asset in allowed,"unapproved or uncertain-rights input")
        seen.add(asset)
    return d

# This intentionally projects only these fixed aggregate numbers; no scene path, hierarchy,
# renderer names/GUIDs, mesh hashes, per-tile raw rows, textures, materials, scope or host IDs.
BOUNDS={
 "nodes":(1,100000),"meshRenderers":(0,50000),"meshRenderersWithMesh":(0,50000),
 "activeEnabledMeshRenderers":(0,50000),"uniqueMeshObjects":(0,50000),
 "skinnedExcluded":(0,50000),"otherRenderersExcluded":(0,50000),
 "placementTriangles":(0,1500000000000000),"activeEnabledPlacementTriangles":(0,1500000000000000),
 "placementTriangleBudget":(1,1000000000000),"rendererTriangleBudget":(1,1000000000000),
 "rendererBudgetExceeded":(0,50000),"nonTriangleSubmeshes":(0,1000000),
 "missingMeshReferences":(0,50000),"orphanMeshFilters":(0,100000),
 "noSameObjectEnabledCollider":(0,50000),"emptyMeshColliders":(0,1000000),
 "terrainCount":(0,512),"eligibleTerrainCount":(0,512),"unsupportedTerrains":(0,512),
 "terrainColliderWarnings":(0,512),"interiorTerrainOverlapPairs":(0,130816),
 "seamPairs":(0,4096),"seamSamples":(0,300000),"verticalMismatchSeams":(0,4096),
 "horizontalOffsetSeams":(0,4096),"cappedSeams":(0,4096),
}
HARD_ZERO=("missingMeshReferences","emptyMeshColliders","unsupportedTerrains","terrainColliderWarnings",
           "interiorTerrainOverlapPairs","verticalMismatchSeams","horizontalOffsetSeams",
           "rendererBudgetExceeded")

AGGREGATE_FIELDS=set(BOUNDS)|{"placementBudgetExceeded","heightToleranceMetres","adjacencyToleranceMetres"}

def validate_aggregate_metrics(m):
    """Single authoritative aggregate gate for native admission, promotion and batch readback."""
    exact(m,AGGREGATE_FIELDS,"aggregate metrics")
    for k,(lo,hi) in BOUNDS.items():integer(m[k],lo,hi,k)
    boolean(m["placementBudgetExceeded"],"placement exceeded")
    finite(m["heightToleranceMetres"],.0001,10,"height tolerance")
    finite(m["adjacencyToleranceMetres"],.001,1,"edge tolerance")
    r=m["meshRenderers"];valid=m["meshRenderersWithMesh"];terrain=m["terrainCount"];pairs=m["seamPairs"]
    require(r+m["skinnedExcluded"]+m["otherRenderersExcluded"]<=50000,"renderer total invariant")
    require(valid<=r and m["activeEnabledMeshRenderers"]<=valid and m["uniqueMeshObjects"]<=valid and (valid==0 or m["uniqueMeshObjects"]>0),"renderer subset invariant")
    require(m["missingMeshReferences"]==r-valid and m["rendererBudgetExceeded"]<=valid and m["noSameObjectEnabledCollider"]<=valid,"renderer diagnostics invariant")
    require(m["activeEnabledPlacementTriangles"]<=m["placementTriangles"] and (m["activeEnabledMeshRenderers"]>0 or m["activeEnabledPlacementTriangles"]==0) and m["placementBudgetExceeded"]==(m["placementTriangles"]>m["placementTriangleBudget"]),"placement budget invariant")
    require(m["eligibleTerrainCount"]+m["unsupportedTerrains"]==terrain and m["terrainColliderWarnings"]<=terrain,"terrain subset invariant")
    require(pairs+m["interiorTerrainOverlapPairs"]<=m["eligibleTerrainCount"]*(m["eligibleTerrainCount"]-1)//2,"terrain pair invariant")
    require(2*pairs<=m["seamSamples"]<=257*pairs and all(m[x]<=pairs for x in ("verticalMismatchSeams","horizontalOffsetSeams","cappedSeams")),"seam sample invariant")
    return m

def metrics(raw):
    d=parse(raw);require(isinstance(d,dict) and d.get("schema")=="worldforge.scene-audit.v1","scene audit schema")
    try:m={k:d[k] for k in AGGREGATE_FIELDS}
    except KeyError as e:raise Refusal("missing required audit aggregate") from e
    validate_aggregate_metrics(m)
    m["heightToleranceMetres"]=float(m["heightToleranceMetres"])
    m["adjacencyToleranceMetres"]=float(m["adjacencyToleranceMetres"])
    valid=m["meshRenderersWithMesh"];pairs=m["seamPairs"]
    # Inspect sizes only, not the private names/paths or example identities within these lists.
    for field,limit in (("worstRenderers",20),("worstSeams",80),("diagnosticExamples",80)):
        require(isinstance(d.get(field),list) and len(d[field])<=limit,"diagnostic row budget")
    require(len(d["worstRenderers"])==min(valid,20) and len(d["worstSeams"])==min(pairs,80),"ranked row count invariant")
    require(integer(d.get("omittedRendererRows"),0,50000,"omitted renderer rows")==valid-len(d["worstRenderers"]) and integer(d.get("omittedSeamRows"),0,4096,"omitted seam rows")==pairs-len(d["worstSeams"]),"omitted row count invariant")
    return m

def evidence_labels(m):
    pairs=m["seamPairs"];sampled=pairs>0
    return {
        "meshMetric":"static-ordinary-placement-triangles-not-rendered-frame",
        "footprintAdjacency":{"eligibleTerrainPairs":pairs,"overlappingBoundsPairs":m["interiorTerrainOverlapPairs"],"semantics":"axis-aligned-bounds-only"},
        "commonSpan":{"status":"bounded-common-span-samples" if sampled else "no-eligible-pairs",
            "samples":m["seamSamples"],"cappedPairs":m["cappedSeams"],"spanLengthsMetres":None},
        "worldYHeight":{"status":"sampled-discontinuity" if m["verticalMismatchSeams"] else
            "within-sampled-tolerance" if sampled else "unknown-no-sampled-pairs",
            "mismatchPairs":m["verticalMismatchSeams"],"toleranceMetres":m["heightToleranceMetres"]},
        "horizontalOffsets":{"reportedPairs":m["horizontalOffsetSeams"],"semantics":"edge-offset-not-collision-gap-proof"},
        "terrainHoles":"unknown-not-measured",
        "physicalSupport":"unknown-not-measured",
        "physicalCrossing":"not-measured",
        "intentionalGapOrBridge":"not-classified-no-fill-recommendation",
        "colliderMeaning":"reference-diagnostics-only-parent-child-trigger-coverage-not-proven",
        "perFrameEvidence":"not-recorded-by-scene-audit",
    }

def validity(m,proof):
    missing=[k for k in HARD_ZERO if m[k]!=0]
    if m["placementBudgetExceeded"]:missing.append("placementBudgetExceeded")
    if m["eligibleTerrainCount"]>1 and not m["seamPairs"]:missing.append("no-eligible-pairs")
    return {"nativeExecutionCompleted":proof["nativeExecutionCompleted"],
            "nativeTestsPassed":proof["nativeTestsPassed"],"nativeExitCode":proof["nativeExitCode"],
            "staticQaGatePassed":proof["nativeExitCode"]==0 and proof["nativeTestsPassed"] and not missing,
            "staticQaGateFailures":missing,"physicalCrossingVerified":False,"renderedFrameComparisonVerified":False}

def require_accepted_seam_coverage(task,outcome,a,b):
    """Conservative aggregate guard; identity/geometry still needs private native review."""
    if task!="terrain-seam" or outcome!="accepted-static-qa":
        return
    before,after=a["metrics"],b["metrics"]
    # A positive seam comparison may not discard tiles/sampled pairs or
    # reduce the sampling grid. Capped coverage remains needs-review.
    require(before["seamPairs"]>0 and after["seamPairs"]>0 and
        before["cappedSeams"]==after["cappedSeams"]==0 and
        all(before[k]==after[k] for k in ("terrainCount","eligibleTerrainCount","seamPairs","seamSamples")),
        "terrain seam coverage must remain nonempty, comparable and uncapped")

def descriptor(raws,role,ad,allowed,test_only):
    refs=exact(ad[role],("auditSha256","nativeReceiptSha256","runProofSha256","inventorySha256"),role)
    for k in refs:sha(refs[k],role+" "+k)
    for k,field in (("audit","auditSha256"),("native","nativeReceiptSha256"),("proof","runProofSha256"),("inventory","inventorySha256")):
        require(digest(raws[k])==refs[field],role+" "+k+" hash mismatch")
    inv=inventory(raws["inventory"],allowed)
    m=metrics(raws["audit"])
    proof=exact(parse(raws["proof"]),("schema","actualNativeExecution","fixture","nativeExecutionCompleted",
        "sourceRevision","sourceManifestSha256","auditSha256","nativeReceiptSha256","inventorySha256",
        "nativeLogSha256","nativeTestReceiptSha256","runIdentitySha256","comparisonContextSha256",
        "scopeContractSha256","sourceFamilySha256","unityVersion","nativeExitCode","nativeTestsPassed",
        "sceneAuditComplete","evidenceReviewed","frameEvidencePresent","traversalEvidencePresent"),role+" run proof")
    require(proof["schema"]=="are.worldforge.native-qa-run-proof.v1","native proof schema")
    require(proof["fixture"] is test_only and proof["actualNativeExecution"] is (not test_only),"native proof fixture/actual flag")
    require(proof["nativeExecutionCompleted"] is True and proof["sceneAuditComplete"] is True and proof["evidenceReviewed"] is True,
            "actual execution/scene audit/evidence review incomplete")
    require(proof["frameEvidencePresent"] is False and proof["traversalEvidencePresent"] is False,
            "frame or physical-crossing claims require separate authentic measurement protocol")
    require(revision(proof["sourceRevision"],"proof revision")==inv["sourceRevision"] and
            sha(proof["sourceManifestSha256"],"proof source manifest")==inv["sourceManifestSha256"],"proof source/inventory mismatch")
    for field in ("auditSha256","nativeReceiptSha256","inventorySha256"):
        require(sha(proof[field],field)==refs[field],"proof digest mismatch")
    for field in ("comparisonContextSha256","scopeContractSha256","sourceFamilySha256"):
        require(sha(proof[field],field)==ad[field],"pair context mismatch")
    for field in ("nativeLogSha256","nativeTestReceiptSha256","runIdentitySha256"):
        sha(proof[field],field)
    require(isinstance(proof["unityVersion"],str) and VERSION.fullmatch(proof["unityVersion"]),"Unity version invalid")
    integer(proof["nativeExitCode"],0,255,"native exit")
    boolean(proof["nativeTestsPassed"],"native tests")
    n=parse(raws["native"]);require(isinstance(n,dict),"native receipt")
    require(n.get("phase") in ("real-import-snapshot-and-scene-build","native-world-scene-audit"),"unrecognized native QA receipt phase")
    require(n.get("unityVersion")==proof["unityVersion"] and n.get("sceneAuditSha256")==refs["auditSha256"],"native receipt binding")
    for source,dest in (("sceneAuditPlacementTriangles","placementTriangles"),("sceneAuditEligibleTerrains","eligibleTerrainCount"),
                        ("sceneAuditPairs","seamPairs"),("sceneAuditSamples","seamSamples"),
                        ("sceneAuditHeightMismatches","verticalMismatchSeams"),("sceneAuditOffsetSeams","horizontalOffsetSeams")):
        require(type(n.get(source)) is int and n[source]==m[dest],"native summary disagrees with audited aggregate")
    return {"sourceRevision":inv["sourceRevision"],"sourceManifestSha256":inv["sourceManifestSha256"],
            "completeDependencyInventorySha256":inv["completeDependencyInventorySha256"],"assetCount":len(inv["assetDigests"]),
            **refs,"nativeLogSha256":proof["nativeLogSha256"],"nativeTestReceiptSha256":proof["nativeTestReceiptSha256"],
            "runIdentitySha256":proof["runIdentitySha256"],"unityVersion":proof["unityVersion"],
            "metrics":m,"qualityEvidence":evidence_labels(m),"validity":validity(m,proof)}

def _validate_pair(*,allowlist_bytes,allowlist_pin,admission_bytes,admission_pin,baseline,candidate,test_only=False):
    require(digest(admission_bytes)==sha(admission_pin,"reviewed admission pin"),"admission SHA mismatch")
    ad=exact(parse(admission_bytes),("schema","purpose","evidenceMode","allowlistSha256","approvalEvidenceSha256",
        "comparisonContextSha256","scopeContractSha256","sourceFamilySha256","taskKind","reviewedOutcome",
        "reviewEvidenceSha256","baseline","candidate"),"admission")
    require(ad["schema"]=="are.worldforge.qa-admission.v1" and ad["purpose"]=="internal-reviewed-candidate","admission schema/purpose")
    require(ad["evidenceMode"]==("synthetic-test" if test_only else "actual-native"),"only actual native evidence is admissible")
    require(sha(ad["allowlistSha256"],"admission allowlist")==allowlist_pin,"admission allowlist pin mismatch")
    for field in ("approvalEvidenceSha256","comparisonContextSha256","scopeContractSha256","sourceFamilySha256","reviewEvidenceSha256"):
        sha(ad[field],field)
    task=enum(ad["taskKind"],TASKS,"task kind")
    outcome=enum(ad["reviewedOutcome"],OUTCOMES,"review outcome")
    allowed,rights_approval=allowlist(allowlist_bytes,allowlist_pin)
    a=descriptor(baseline,"baseline",ad,allowed,test_only)
    b=descriptor(candidate,"candidate",ad,allowed,test_only)
    require(a["runIdentitySha256"]!=b["runIdentitySha256"] and a["runProofSha256"]!=b["runProofSha256"],"duplicate native run used as a pair")
    require(a["unityVersion"]==b["unityVersion"],"different Unity versions are not comparable for this contract")
    for field in ("placementTriangleBudget","rendererTriangleBudget","heightToleranceMetres","adjacencyToleranceMetres"):
        require(a["metrics"][field]==b["metrics"][field],"different QA budget/tolerance")
    if outcome=="accepted-static-qa":
        require(task!="intentional-gap-bridge","intentional gap/bridge needs genuine physical support and traversal evidence")
        require(b["validity"]["staticQaGatePassed"],"reviewed accepted label contradicts actual static QA gate")
    require_accepted_seam_coverage(task,outcome,a,b)
    # Order-independent pair identity prevents replaying the same two runs with roles inverted.
    # A corrected label or inverse roles on the same pair produces a conflict, not a second example.
    pair_material={"schema":TEST_SCHEMA if test_only else SCHEMA,"runProofs":sorted([a["runProofSha256"],b["runProofSha256"]]),
        "comparisonContextSha256":ad["comparisonContextSha256"],"scopeContractSha256":ad["scopeContractSha256"],
        "sourceFamilySha256":ad["sourceFamilySha256"],"taskKind":task}
    deltas={field:b["metrics"][field]-a["metrics"][field] for field in BOUNDS if field not in
            ("placementTriangleBudget","rendererTriangleBudget")}
    return {"schema":TEST_SCHEMA if test_only else SCHEMA,
            "comparisonId":digest(canonical(pair_material)),"eventKind":"worldforge_qa_comparison",
            "status":"non-export-test-validation" if test_only else "internal-review-candidate-not-exported",
            "productionRecord":not test_only,"exportEligible":False,"trainingInvoked":False,
            "origin":"synthetic-test" if test_only else "owner-internal-reviewed-native",
            "allowlistSha256":allowlist_pin,"rightsApprovalEvidenceSha256":rights_approval,
            "admissionSha256":admission_pin,"approvalEvidenceSha256":ad["approvalEvidenceSha256"],
            "reviewEvidenceSha256":ad["reviewEvidenceSha256"],
            "comparisonContextSha256":ad["comparisonContextSha256"],"scopeContractSha256":ad["scopeContractSha256"],
            "sourceFamilySha256":ad["sourceFamilySha256"],
            "holdoutGroupSha256":ad["sourceFamilySha256"],
            "taskKind":task,"reviewedOutcome":outcome,"baseline":a,"candidate":b,
            "candidateMinusBaseline":deltas,"renderedFrameMetrics":None,
            "physicalTraversalMetrics":None,"automaticRepairRecommendation":None}

def admit(**kwargs):
    # No public test flag or CLI bypass exists.
    return _validate_pair(**kwargs,test_only=False)

def verify_projection(record):
    exact(record,("schema","comparisonId","eventKind","status","productionRecord","exportEligible","trainingInvoked","origin",
        "allowlistSha256","rightsApprovalEvidenceSha256","admissionSha256","approvalEvidenceSha256","reviewEvidenceSha256",
        "comparisonContextSha256","scopeContractSha256","sourceFamilySha256","holdoutGroupSha256","taskKind","reviewedOutcome",
        "baseline","candidate","candidateMinusBaseline","renderedFrameMetrics","physicalTraversalMetrics","automaticRepairRecommendation"),"projected record")
    require(record["schema"]==SCHEMA and record["productionRecord"] is True and record["exportEligible"] is False
        and record["trainingInvoked"] is False and record["eventKind"]=="worldforge_qa_comparison"
        and record["status"]=="internal-review-candidate-not-exported" and record["origin"]=="owner-internal-reviewed-native",
        "only internal actual-native review candidates may be written")
    require(record["renderedFrameMetrics"] is None and record["physicalTraversalMetrics"] is None and
        record["automaticRepairRecommendation"] is None,"unsupported evidence or automatic action")
    for field in ("allowlistSha256","rightsApprovalEvidenceSha256","admissionSha256","approvalEvidenceSha256",
        "reviewEvidenceSha256","comparisonContextSha256","scopeContractSha256","sourceFamilySha256","holdoutGroupSha256"):
        sha(record[field],field)
    require(record["holdoutGroupSha256"]==record["sourceFamilySha256"],"holdout family mismatch")
    task=enum(record["taskKind"],TASKS,"task kind")
    outcome=enum(record["reviewedOutcome"],OUTCOMES,"review outcome")
    for role in ("baseline","candidate"):
        d=exact(record[role],("sourceRevision","sourceManifestSha256","completeDependencyInventorySha256","assetCount",
            "auditSha256","nativeReceiptSha256","runProofSha256","inventorySha256","nativeLogSha256","nativeTestReceiptSha256",
            "runIdentitySha256","unityVersion","metrics","qualityEvidence","validity"),role)
        revision(d["sourceRevision"],"source revision")
        for field in ("sourceManifestSha256","completeDependencyInventorySha256","auditSha256","nativeReceiptSha256",
            "runProofSha256","inventorySha256","nativeLogSha256","nativeTestReceiptSha256","runIdentitySha256"):
            sha(d[field],field)
        integer(d["assetCount"],1,MAX_INPUT_ASSETS,"asset count")
        require(isinstance(d["unityVersion"],str) and VERSION.fullmatch(d["unityVersion"]),"Unity version")
        m=validate_aggregate_metrics(d["metrics"])
        require(canonical(d["qualityEvidence"])==canonical(evidence_labels(m)),"quality label projection mismatch")
        v=exact(d["validity"],("nativeExecutionCompleted","nativeTestsPassed","nativeExitCode","staticQaGatePassed","staticQaGateFailures",
            "physicalCrossingVerified","renderedFrameComparisonVerified"),"validity")
        require(v["nativeExecutionCompleted"] is True,"execution incomplete")
        boolean(v["nativeTestsPassed"],"native tests")
        integer(v["nativeExitCode"],0,255,"native exit")
        require(canonical(v)==canonical(validity(m,v)),"validity projection mismatch")
    a,b=record["baseline"],record["candidate"]
    require(a["runIdentitySha256"]!=b["runIdentitySha256"] and a["runProofSha256"]!=b["runProofSha256"],"duplicate runs")
    require(a["unityVersion"]==b["unityVersion"],"Unity version mismatch")
    for field in ("placementTriangleBudget","rendererTriangleBudget","heightToleranceMetres","adjacencyToleranceMetres"):
        require(a["metrics"][field]==b["metrics"][field],"budget/tolerance mismatch")
    if outcome=="accepted-static-qa":
        require(task!="intentional-gap-bridge" and b["validity"]["staticQaGatePassed"],"accepted label contradicts QA evidence")
    require_accepted_seam_coverage(task,outcome,a,b)
    deltas={field:b["metrics"][field]-a["metrics"][field] for field in BOUNDS if field not in
            ("placementTriangleBudget","rendererTriangleBudget")}
    require(canonical(record["candidateMinusBaseline"])==canonical(deltas),"delta projection mismatch")
    material={"schema":SCHEMA,"runProofs":sorted([a["runProofSha256"],b["runProofSha256"]]),
        "comparisonContextSha256":record["comparisonContextSha256"],"scopeContractSha256":record["scopeContractSha256"],
        "sourceFamilySha256":record["sourceFamilySha256"],"taskKind":task}
    require(record["comparisonId"]==digest(canonical(material)),"comparison identity mismatch")

def write_record(output_dir,record):
    verify_projection(record)
    status,path=_publish_bytes(output_dir,record["comparisonId"],canonical(record))
    return ("written-review-candidate" if status=="written-exclusive-file" else status),path

def _publish_bytes(output_dir,identifier,payload):
    # Low-level exclusive publish used for candidate records or explicitly test-only fixture bytes.
    directory=Path(output_dir).absolute()
    require(directory.resolve(strict=True)==directory and directory.is_dir(),"existing nonlinked output directory required")
    live=Path("/var/lib/unityarpg/.local/state/are-softwaregpu")
    require(directory!=live and live not in directory.parents,"never write to production learner/export state")
    path=directory/(sha(identifier,"comparison identity")+".json")
    if os.path.lexists(path):
        require(read_file(path)==payload,"comparison identity exists with different bytes")
        return "deduplicated",path
    fd,tmp=tempfile.mkstemp(prefix=".wf-qa-",suffix=".tmp",dir=directory)
    try:
        with os.fdopen(fd,"wb") as stream:
            stream.write(payload);stream.flush();os.fsync(stream.fileno())
        try:os.link(tmp,path)
        except FileExistsError:
            require(read_file(path)==payload,"concurrent comparison identity conflict")
            return "deduplicated",path
    finally:os.unlink(tmp)
    return "written-exclusive-file",path

def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--allowlist",type=Path,required=True)
    p.add_argument("--approved-allowlist-sha256",required=True)
    p.add_argument("--admission",type=Path,required=True)
    p.add_argument("--approved-admission-sha256",required=True)
    for role in ("baseline","candidate"):
        for field in ("audit","native","proof","inventory"):
            p.add_argument(f"--{role}-{field}",type=Path,required=True)
    p.add_argument("--output-dir",type=Path)
    p.add_argument("--validate-only",action="store_true")
    args=p.parse_args(argv)
    require(args.validate_only!=(args.output_dir is not None),"choose validate-only or explicit local output-dir")
    try:
        record=admit(allowlist_bytes=read_file(args.allowlist),allowlist_pin=args.approved_allowlist_sha256,
            admission_bytes=read_file(args.admission),admission_pin=args.approved_admission_sha256,
            baseline={k:read_file(getattr(args,"baseline_"+k)) for k in ("audit","native","proof","inventory")},
            candidate={k:read_file(getattr(args,"candidate_"+k)) for k in ("audit","native","proof","inventory")})
        status="validated-only-not-exported"
        if not args.validate_only:status,_=write_record(args.output_dir,record)
        print(json.dumps({"status":status,"comparisonId":record["comparisonId"],"recordSha256":digest(canonical(record)),
                          "exportEligible":False,"trainingInvoked":False},sort_keys=True))
    except (Refusal,OSError) as exc:
        # Fixed validation messages only; do not print arbitrary source data or file content.
        print(json.dumps({"status":"refused","reason":str(exc) if isinstance(exc,Refusal) else type(exc).__name__},sort_keys=True))
        return 2
    return 0
if __name__=="__main__":raise SystemExit(main())
