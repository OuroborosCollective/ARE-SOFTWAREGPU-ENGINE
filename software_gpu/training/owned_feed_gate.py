#!/usr/bin/env python3
"""Candidate narrow rights gate for the EXISTING WorldForge geometry feed.

Not installed or invoked by the live feeder. No asset queue submit, export,
learning database or network access. Intended integration point is immediately
before the existing Blender prepare/submit path after a shadow audit and owner review.
"""
from pathlib import Path
import hashlib,os,stat
from .worldforge_qa_admission import exact,parse,sha,require,enum,digest,MAX_INPUT_ASSETS,Refusal

MAX_SOURCE_BYTES=64*1024*1024

def approved_sources(raw,pin):
    require(digest(raw)==sha(pin,"reviewed feeder allowlist pin"),"feed allowlist hash mismatch")
    d=exact(parse(raw),("schema","purpose","ownerApprovalEvidenceSha256","entries"),"feed rights allowlist")
    require(d["schema"]=="are.worldforge.owned-feed-inputs.v1" and
            d["purpose"]=="internal-static-geometry-render-learning-aggregate-only","feed rights scope mismatch")
    sha(d["ownerApprovalEvidenceSha256"],"owner rights evidence")
    entries=d["entries"];require(isinstance(entries,list) and 1<=len(entries)<=MAX_INPUT_ASSETS,"feed allowlist budget")
    allowed={}
    for item in entries:
        x=exact(item,("assetSha256","provenanceEvidenceSha256","rightsBasis","geometryReviewPermitted",
            "aggregateLearningExportPermitted"),"feed asset")
        ident=sha(x["assetSha256"],"asset content")
        sha(x["provenanceEvidenceSha256"],"asset provenance proof")
        enum(x["rightsBasis"],{"owner-created-original","owner-created-procedural"},"rights basis")
        require(x["geometryReviewPermitted"] is True and x["aggregateLearningExportPermitted"] is True,
                "feed review/aggregate learning not approved")
        require(ident not in allowed,"duplicate feed source")
        allowed[ident]=x["provenanceEvidenceSha256"]
    return allowed

def content_identity(path,root):
    path=Path(path).absolute();root=Path(root).resolve(strict=True)
    require(path.resolve(strict=True)==path and root in path.parents,"source outside admitted directory or linked")
    fd=os.open(path,os.O_RDONLY|os.O_NOFOLLOW)
    try:
        st=os.fstat(fd)
        require(stat.S_ISREG(st.st_mode) and 0<st.st_size<=MAX_SOURCE_BYTES,"invalid source size/type")
        h=hashlib.sha256();count=0
        with os.fdopen(fd,"rb",closefd=False) as handle:
            for block in iter(lambda:handle.read(1<<20),b""):
                count+=len(block);require(count<=MAX_SOURCE_BYTES,"source size changed")
                h.update(block)
        after=os.fstat(fd);current=path.lstat()
        identity=lambda s:(s.st_dev,s.st_ino,s.st_size,s.st_mtime_ns)
        require(count==st.st_size and identity(after)==identity(st)==identity(current),"source changed during rights read")
        return h.hexdigest()
    finally:os.close(fd)

def check_source(path,root,allowlist_bytes,allowlist_pin):
    """Fixed aggregate-only response. Directory membership never proves rights."""
    allowed=approved_sources(allowlist_bytes,allowlist_pin)
    ident=content_identity(path,root)
    if ident not in allowed:
        return {"approved":False,"reason":"rights-unverified-skip","sourceSha256":None,"provenanceEvidenceSha256":None}
    return {"approved":True,"reason":"exact-owner-content-allowlisted","sourceSha256":ident,
            "provenanceEvidenceSha256":allowed[ident],"allowlistSha256":allowlist_pin}

def derivative_binding(*,parent_result,derivative_sha256,recipe_sha256,reviewed_recipe_pin):
    """Local provenance basis only. Root-reviewed recipe must add no third-party content.
    This does not submit the derivative or grant new export rights.
    """
    exact(parent_result,("approved","reason","sourceSha256","provenanceEvidenceSha256","allowlistSha256"),"approved parent gate")
    require(parent_result["approved"] is True and parent_result["reason"]=="exact-owner-content-allowlisted","original not rights-approved")
    require(sha(recipe_sha256,"recipe source")==sha(reviewed_recipe_pin,"reviewed recipe pin"),"unreviewed derivative recipe")
    return {"schema":"are.worldforge.owned-derivative-local-provenance.v1",
        "parentSha256":sha(parent_result["sourceSha256"],"approved parent"),"derivativeSha256":sha(derivative_sha256,"derivative bytes"),
        "recipeSha256":recipe_sha256,"parentRightsEvidenceSha256":sha(parent_result["provenanceEvidenceSha256"],"rights evidence"),
        "allowlistSha256":sha(parent_result["allowlistSha256"],"allowlist"),"status":"local-provenance-only-no-export",
        "exportEligible":False}
