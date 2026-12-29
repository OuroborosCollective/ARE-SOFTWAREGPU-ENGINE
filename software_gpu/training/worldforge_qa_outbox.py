"""Opt-in typed WorldForge QA outbox partition, alongside—not inside—the v1 learner events.

Explicit migration only. No renderer calls, training, networking or customer data.
Normal v1 schema, triggers, stream identity, batches, assignments and acknowledgments
are not modified. Fixture lanes are private test-only protocols, rejected by the
production bridge/dispatcher. Existing export service may opt into this lane.
"""
from __future__ import annotations
from dataclasses import dataclass
import argparse, base64, hashlib, json, os, re, stat
from pathlib import Path
from . import learning_export as v1
from . import worldforge_qa_admission as admission

PREFIX="are_worldforge_qa_"
META=PREFIX+"meta_v1";EVENTS=PREFIX+"events_v1";BATCHES=PREFIX+"batches_v1";ASSIGN=PREFIX+"assignments_v1"
PROTOCOL="are.worldforge.qa-capture.v1"
EVENT_PROTOCOL="are.worldforge.qa-event.v1";BATCH_PROTOCOL="are.worldforge.qa-export-batch.v1"
CONTEXT_PROTOCOL="are.worldforge.qa-export-context.v1"
FIXTURE_EVENT="are.worldforge.qa-test-event.v1";FIXTURE_BATCH="are.worldforge.qa-test-export-batch.v1"
PARTITION="worldforge-qa-v1"
REMOTE_PARTITION="worldforge-qa"
MAX_BATCH_RECORDS=1500;MAX_TRANSPORT_BYTES=64*1024*1024;MAX_EVENT_BYTES=256*1024
_ID=re.compile(r"[0-9a-f]{32}\Z")
_SHA=re.compile(r"[0-9a-f]{64}\Z")
def canonical(d):return admission.canonical(d)
def digest(b):return hashlib.sha256(b).hexdigest()
def require(ok,msg):
    if not ok:raise ValueError(msg)

# Separate prefix; never rebuild/change v1 objects or SQLite app/user_version.
_OBJECTS={
 META:f"""CREATE TABLE {META}(singleton INTEGER PRIMARY KEY CHECK(singleton=1),protocol TEXT NOT NULL,
 parent_stream_id TEXT NOT NULL,stream_id TEXT NOT NULL UNIQUE,fixture_only INTEGER NOT NULL CHECK(fixture_only IN(0,1)),
 context_json TEXT NOT NULL,context_sha256 TEXT NOT NULL)""",
 EVENTS:f"""CREATE TABLE {EVENTS}(event_seq INTEGER PRIMARY KEY AUTOINCREMENT,comparison_id TEXT NOT NULL UNIQUE,
 event_json TEXT NOT NULL,event_sha256 TEXT NOT NULL)""",
 BATCHES:f"""CREATE TABLE {BATCHES}(batch_id TEXT PRIMARY KEY,stream_id TEXT NOT NULL,state TEXT NOT NULL CHECK(state IN('pending','acked')),
 record_count INTEGER NOT NULL CHECK(record_count BETWEEN 1 AND 1500),first_seq INTEGER NOT NULL,last_seq INTEGER NOT NULL,
 sha256 TEXT NOT NULL,payload BLOB NOT NULL,manifest_json TEXT NOT NULL,remote_receipt_json TEXT,
 CHECK((state='pending' AND remote_receipt_json IS NULL) OR (state='acked' AND remote_receipt_json IS NOT NULL)))""",
 ASSIGN:f"""CREATE TABLE {ASSIGN}(event_seq INTEGER PRIMARY KEY REFERENCES {EVENTS}(event_seq),batch_id TEXT NOT NULL REFERENCES {BATCHES}(batch_id),
 position INTEGER NOT NULL,UNIQUE(batch_id,position))""",
 PREFIX+"one_pending_v1":f"CREATE UNIQUE INDEX {PREFIX}one_pending_v1 ON {BATCHES}(stream_id) WHERE state='pending'",
}
for table in (META,EVENTS,ASSIGN):
    for action in ("UPDATE","DELETE"):
        name=f"{table}_no_{action.lower()}"
        _OBJECTS[name]=f"CREATE TRIGGER {name} BEFORE {action} ON {table} BEGIN SELECT RAISE(ABORT,'QA_IMMUTABLE'); END"
for table,condition in (
    (META,"singleton=NEW.singleton"),
    (EVENTS,"comparison_id=NEW.comparison_id OR event_seq=NEW.event_seq"),
    (ASSIGN,"event_seq=NEW.event_seq OR (batch_id=NEW.batch_id AND position=NEW.position)"),
    (BATCHES,"batch_id=NEW.batch_id OR (stream_id=NEW.stream_id AND state='pending' AND NEW.state='pending')")):
    name=f"{table}_no_replace"
    _OBJECTS[name]=f"""CREATE TRIGGER {name} BEFORE INSERT ON {table}
    WHEN EXISTS(SELECT 1 FROM {table} WHERE {condition})
    BEGIN SELECT RAISE(ABORT,'QA_IMMUTABLE'); END"""
name=f"{BATCHES}_no_delete";_OBJECTS[name]=f"CREATE TRIGGER {name} BEFORE DELETE ON {BATCHES} BEGIN SELECT RAISE(ABORT,'QA_IMMUTABLE'); END"
name=f"{BATCHES}_guard_update"
_OBJECTS[name]=f"""CREATE TRIGGER {name} BEFORE UPDATE ON {BATCHES}
 WHEN NOT(OLD.state='pending' AND NEW.state='acked' AND OLD.remote_receipt_json IS NULL
 AND NEW.remote_receipt_json IS NOT NULL AND NEW.batch_id=OLD.batch_id AND NEW.stream_id=OLD.stream_id
 AND NEW.record_count=OLD.record_count AND NEW.first_seq=OLD.first_seq AND NEW.last_seq=OLD.last_seq
 AND NEW.sha256=OLD.sha256 AND NEW.payload=OLD.payload AND NEW.manifest_json=OLD.manifest_json)
 BEGIN SELECT RAISE(ABORT,'QA_IMMUTABLE'); END"""

@dataclass(frozen=True)
class QABatch:
    batch_id:str;stream_id:str;record_count:int;first_seq:int;last_seq:int;sha256:str;payload:bytes;manifest:dict

def _enabled(conn):
    return conn.execute("SELECT 1 FROM sqlite_master WHERE name=?",(META,)).fetchone() is not None

def _stream(parent,fixture):
    return digest(f"{PROTOCOL}:{parent}:{int(fixture)}".encode())[:32]
def _context(parent,stream,fixture):
    return canonical({"protocol":CONTEXT_PROTOCOL,"stream_id":stream,"parent_v1_stream_id":parent,
        "fixture_only":fixture,"event_schema":FIXTURE_EVENT if fixture else EVENT_PROTOCOL,
        "record_schema":admission.TEST_SCHEMA if fixture else admission.SCHEMA,
        "semantics":"private owner-authorized aggregate world QA; not renderer samples, frame performance or training",
        "partition":REMOTE_PARTITION})

def _verify(conn,fixture=False):
    parent=v1._verify_capture(conn)["stream_id"]
    for name,sql in _OBJECTS.items():
        row=conn.execute("SELECT sql FROM sqlite_master WHERE name=?",(name,)).fetchone()
        require(row is not None and row[0] and v1._normalize_sql(row[0])==v1._normalize_sql(sql),"QA_SCHEMA_CHANGED:"+name)
    rows=conn.execute(f"SELECT * FROM {META}").fetchall()
    require(len(rows)==1,"QA_META_INVALID");m=dict(rows[0]);stream=_stream(parent,fixture)
    require(m["protocol"]==PROTOCOL and m["parent_stream_id"]==parent and m["stream_id"]==stream and
            m["fixture_only"]==int(fixture) and stream!=parent,"QA_LANE_OR_PARENT_MISMATCH")
    ctx=_context(parent,stream,fixture)
    require(m["context_json"].encode()==ctx and m["context_sha256"]==digest(ctx),"QA_CONTEXT_INVALID")
    return m

def _enable(path,*,fixture=False):
    with v1._connection(path,write=True) as conn,v1._transaction(conn,write=True):
        parent=v1._verify_capture(conn)["stream_id"]
        if not _enabled(conn):
            require(not conn.execute("SELECT name FROM sqlite_master WHERE name GLOB ?",(PREFIX+"*",)).fetchall(),"QA_SCHEMA_COLLISION")
            for sql in _OBJECTS.values():conn.execute(sql)
            stream=_stream(parent,fixture);ctx=_context(parent,stream,fixture)
            conn.execute(f"INSERT INTO {META} VALUES(1,?,?,?,?,?,?)",(PROTOCOL,parent,stream,int(fixture),ctx.decode(),digest(ctx)))
        _verify(conn,fixture)
        return _status(conn,fixture)

def enable(path):
    """Explicit reviewed migration; never implicitly called by stage/status/delivery."""
    return _enable(path)
def _status(conn,fixture=False):
    m=_verify(conn,fixture)
    total=conn.execute(f"SELECT COUNT(*) FROM {EVENTS}").fetchone()[0]
    assigned=conn.execute(f"SELECT COUNT(*) FROM {ASSIGN}").fetchone()[0]
    ack=conn.execute(f"SELECT COUNT(*) FROM {ASSIGN} a JOIN {BATCHES} b ON a.batch_id=b.batch_id WHERE b.state='acked'").fetchone()[0]
    pending=conn.execute(f"SELECT batch_id FROM {BATCHES} WHERE state='pending'").fetchone()
    return {"enabled":True,"stream_id":m["stream_id"],"parent_v1_stream_id":m["parent_stream_id"],
        "fixture_only":fixture,"total_qa_events":total,"available_qa_events":total-assigned,
        "acknowledged_qa_events":ack,"pending_batch_id":pending[0] if pending else None}

def status(path,*,_fixture=False):
    with v1._connection(path) as conn,v1._transaction(conn):
        v1._verify_capture(conn)
        if not _enabled(conn):return {"enabled":False,"total_qa_events":0,"available_qa_events":0,"acknowledged_qa_events":0}
        return _status(conn,_fixture)

def _policy(raw,pin,record):
    require(digest(raw)==admission.sha(pin,"root promotion policy pin"),"QA_POLICY_HASH")
    p=admission.exact(admission.parse(raw),("schema","purpose","destination","ownerApprovalEvidenceSha256","families"),"promotion policy")
    require(p["schema"]=="are.worldforge.qa-export-policy.v1" and p["purpose"]=="private-internal-world-qa-aggregate-export"
            and p["destination"]=="existing-private-learning-dataset/worldforge-qa","QA_POLICY_SCOPE")
    approval=admission.sha(p["ownerApprovalEvidenceSha256"],"promotion approval")
    families=p["families"];require(isinstance(families,list) and 1<=len(families)<=100000,"QA_POLICY_FAMILY_LIMIT")
    matched=False;seen=set()
    for entry in families:
        f=admission.exact(entry,("sourceFamilySha256","allowlistSha256","scopeContractSha256","taskKinds"),"approved family")
        family=admission.sha(f["sourceFamilySha256"],"family")
        allow=admission.sha(f["allowlistSha256"],"allowlist")
        contract=admission.sha(f["scopeContractSha256"],"scope contract")
        tasks=f["taskKinds"]
        require(isinstance(tasks,list) and bool(tasks) and all(isinstance(t,str) and t in admission.TASKS for t in tasks) and len(tasks)==len(set(tasks)),"QA_POLICY_TASKS")
        key=(family,allow,contract);require(key not in seen,"QA_POLICY_DUPLICATE_FAMILY");seen.add(key)
        matched|=key==(record["sourceFamilySha256"],record["allowlistSha256"],record["scopeContractSha256"]) and record["taskKind"] in tasks
    require(matched,"QA_POLICY_FAMILY_NOT_APPROVED")
    return approval

def _insert(conn,record,envelope,fixture):
    m=_verify(conn,fixture)
    ident=admission.sha(record["comparisonId"],"comparison identity")
    raw=canonical(envelope)
    require(len(raw)<=MAX_EVENT_BYTES,"QA_EVENT_SIZE")
    expected=digest(raw);old=conn.execute(f"SELECT event_json,event_sha256 FROM {EVENTS} WHERE comparison_id=?",(ident,)).fetchone()
    if old is not None:
        require(old["event_sha256"]==expected and old["event_json"].encode()==raw,"QA_COMPARISON_CONFLICT")
        return {"status":"deduplicated","comparison_id":ident,"stream_id":m["stream_id"]}
    conn.execute(f"INSERT INTO {EVENTS}(comparison_id,event_json,event_sha256) VALUES(?,?,?)",(ident,raw.decode(),expected))
    return {"status":"admitted-qa-event","comparison_id":ident,"stream_id":m["stream_id"]}

def promote(path,record_bytes,policy_bytes,policy_pin):
    """Approved family policy plus previously reviewed actual-native candidate. Does not export."""
    record=admission.parse(record_bytes);admission.verify_projection(record)
    require(record_bytes==canonical(record),"QA_NONCANONICAL_RECORD")
    approval=_policy(policy_bytes,policy_pin,record)
    event={"protocol":EVENT_PROTOCOL,"event_kind":"worldforge_qa_comparison","aggregate":record,
           "export_policy_sha256":policy_pin,"owner_export_policy_evidence_sha256":approval}
    with v1._connection(path,write=True) as conn,v1._transaction(conn,write=True):
        return _insert(conn,record,event,False)

def _insert_fixture(path,record):
    # Private test helper. The resulting lane/context/manifests are visibly fixture-only;
    # every production API rejects fixture mode, even with an otherwise valid schema.
    require(record.get("schema")==admission.TEST_SCHEMA and record.get("productionRecord") is False
            and record.get("origin")=="synthetic-test" and record.get("exportEligible") is False,"QA_NOT_EXPLICIT_TEST_FIXTURE")
    event={"protocol":FIXTURE_EVENT,"event_kind":"worldforge_qa_test_fixture","aggregate":record}
    with v1._connection(path,write=True) as conn,v1._transaction(conn,write=True):
        return _insert(conn,record,event,True)

def _row_line(m,row,fixture):
    raw=row["event_json"].encode();require(digest(raw)==row["event_sha256"],"QA_EVENT_SHA")
    d=admission.parse(raw);require(raw==canonical(d),"QA_EVENT_NONCANONICAL")
    if fixture:
        admission.exact(d,("protocol","event_kind","aggregate"),"fixture envelope")
        require(d["protocol"]==FIXTURE_EVENT and d["event_kind"]=="worldforge_qa_test_fixture"
                and d["aggregate"]["schema"]==admission.TEST_SCHEMA and d["aggregate"]["productionRecord"] is False
                and d["aggregate"]["exportEligible"] is False,"QA_FIXTURE_INVALID")
    else:
        admission.exact(d,("protocol","event_kind","aggregate","export_policy_sha256","owner_export_policy_evidence_sha256"),"QA envelope")
        require(d["protocol"]==EVENT_PROTOCOL and d["event_kind"]=="worldforge_qa_comparison","QA_EVENT_PROTOCOL")
        admission.verify_projection(d["aggregate"])
        admission.sha(d["export_policy_sha256"],"export policy");admission.sha(d["owner_export_policy_evidence_sha256"],"policy proof")
    require(d["aggregate"]["comparisonId"]==row["comparison_id"],"QA_COMPARISON_ID")
    return canonical({"id":m["stream_id"]+":"+str(row["event_seq"]),"stream_id":m["stream_id"],
                      "event_seq":row["event_seq"],**d})

def _batch(m,rows,fixture):
    lines=[];chosen=[];size=0;ctxsize=len(m["context_json"].encode())
    for row in rows:
        line=_row_line(m,row,fixture)
        if size+len(line)+ctxsize>MAX_TRANSPORT_BYTES:
            require(bool(chosen),"QA_SINGLE_EVENT_TRANSPORT_LIMIT");break
        lines.append(line);size+=len(line);chosen.append(row)
    require(bool(chosen),"QA_EMPTY_BATCH")
    payload=b"".join(lines)
    first=chosen[0]["event_seq"];last=chosen[-1]["event_seq"];content=digest(payload)
    bid=f"{m['stream_id']}-{first}-{last}-{content[:16]}"
    manifest={"protocol":FIXTURE_BATCH if fixture else BATCH_PROTOCOL,"stream_id":m["stream_id"],"batch_id":bid,
        "record_count":len(chosen),"first_event_seq":first,"last_event_seq":last,"sha256":content,"bytes":len(payload),
        "context_sha256":m["context_sha256"],"context_bytes":len(m["context_json"].encode()),"fixture_only":fixture}
    return QABatch(bid,m["stream_id"],len(chosen),first,last,content,payload,manifest),chosen

def _read_stored(conn,m,row,fixture):
    require(row is not None,"QA_BATCH_NOT_FOUND")
    rows=conn.execute(f"SELECT e.*,a.position AS assignment_position FROM {ASSIGN} a JOIN {EVENTS} e ON e.event_seq=a.event_seq WHERE a.batch_id=? ORDER BY a.position",(row["batch_id"],)).fetchall()
    require(1<=len(rows)<=MAX_BATCH_RECORDS and [r["assignment_position"] for r in rows]==list(range(len(rows))),"QA_BATCH_ASSIGNMENTS")
    batch,chosen=_batch(m,rows,fixture)
    require(len(chosen)==len(rows) and row["batch_id"]==batch.batch_id and row["stream_id"]==batch.stream_id
        and row["record_count"]==batch.record_count and row["first_seq"]==batch.first_seq and row["last_seq"]==batch.last_seq
        and row["sha256"]==batch.sha256 and row["payload"]==batch.payload and row["manifest_json"]==canonical(batch.manifest).decode(),
        "QA_BATCH_INTEGRITY")
    return batch

def read_batch(path,batch_id,*,_fixture=False):
    with v1._connection(path) as conn,v1._transaction(conn):
        m=_verify(conn,_fixture)
        return _read_stored(conn,m,conn.execute(f"SELECT * FROM {BATCHES} WHERE batch_id=?",(batch_id,)).fetchone(),_fixture)

def _available_rows(conn):
    rows=[];size=0
    cursor=conn.execute(f"SELECT e.* FROM {EVENTS} e WHERE NOT EXISTS(SELECT 1 FROM {ASSIGN} a WHERE a.event_seq=e.event_seq) ORDER BY e.event_seq LIMIT ?",(MAX_BATCH_RECORDS,))
    for row in cursor:
        n=len(row["event_json"].encode());require(n<=MAX_EVENT_BYTES,"QA_EVENT_SIZE")
        if rows and size+n+512>MAX_TRANSPORT_BYTES:break
        size+=n+512;rows.append(row)
    return rows

def prepare(path,*,_fixture=False):
    # Stable read, serialize outside write lock, verify exact rows and pending winner.
    for _ in range(8):
        with v1._connection(path) as conn,v1._transaction(conn):
            if not _enabled(conn):v1._verify_capture(conn);return None
            m=_verify(conn,_fixture)
            pending=conn.execute(f"SELECT * FROM {BATCHES} WHERE state='pending'").fetchone()
            if pending is not None:return _read_stored(conn,m,pending,_fixture)
            rows=_available_rows(conn)
        if not rows:return None
        batch,chosen=_batch(m,rows,_fixture)
        with v1._connection(path,write=True) as conn,v1._transaction(conn,write=True):
            current=_verify(conn,_fixture);require(current==m,"QA_CONTEXT_CHANGED")
            pending=conn.execute(f"SELECT * FROM {BATCHES} WHERE state='pending'").fetchone()
            if pending is not None:return _read_stored(conn,m,pending,_fixture)
            if _available_rows(conn)!=rows:continue
            conn.execute(f"INSERT INTO {BATCHES} VALUES(?,?,?,?,?,?,?,?,?,NULL)",
                (batch.batch_id,batch.stream_id,"pending",batch.record_count,batch.first_seq,batch.last_seq,
                 batch.sha256,batch.payload,canonical(batch.manifest).decode()))
            conn.executemany(f"INSERT INTO {ASSIGN} VALUES(?,?,?)",[(row["event_seq"],batch.batch_id,i) for i,row in enumerate(chosen)])
            return batch
    raise ValueError("QA_PREPARE_RETRY_LIMIT")

def context_payload(path,*,_fixture=False):
    with v1._connection(path) as conn,v1._transaction(conn):
        return _verify(conn,_fixture)["context_json"].encode()

def stage(path,output_dir,*,_fixture=False):
    batch=prepare(path,_fixture=_fixture)
    result={"protocol":"are.worldforge.qa-export-stage.v1","status":"waiting" if batch is None else "pending",
            "outbox":status(path,_fixture=_fixture),"files":None}
    if batch is None:return result
    require(read_batch(path,batch.batch_id,_fixture=_fixture)==batch,"QA_BATCH_CHANGED")
    target=Path(output_dir).expanduser().resolve()/("worldforge-qa-fixture-v1" if _fixture else PARTITION)
    require(not target.is_symlink(),"QA_STAGE_LINK");target.mkdir(parents=True,exist_ok=True)
    jsonl=target/(batch.batch_id+".jsonl");manifest=target/(batch.batch_id+".manifest.json")
    context=target/(batch.stream_id+".context.json");ctx=context_payload(path,_fixture=_fixture)
    require(digest(ctx)==batch.manifest["context_sha256"],"QA_CONTEXT_SHA")
    v1._check_destination(jsonl,path,manifest);v1._check_destination(context,path,jsonl);v1._check_destination(context,path,manifest)
    v1._write_immutable(jsonl,batch.payload,path,manifest)
    v1._write_immutable(manifest,canonical(batch.manifest),path,jsonl)
    v1._write_immutable(context,ctx,path,jsonl)
    v1._sync_directory(target)
    result["files"]={"batch":str(jsonl),"manifest":str(manifest),"context":str(context)}
    return result

def validate_staged(path,output_dir,batch_id):
    """Production-only readback to bind staged files to exact canonical DB bytes."""
    batch=read_batch(path,batch_id)
    target=Path(output_dir).expanduser().resolve()/PARTITION
    context=context_payload(path)
    files=((target/(batch_id+".jsonl"),batch.payload),(target/(batch_id+".manifest.json"),canonical(batch.manifest)),
           (target/(batch.stream_id+".context.json"),context))
    for q,expected in files:
        v1._check_destination(q,path)
        require(q.is_file() and q.stat().st_size==len(expected) and q.read_bytes()==expected,"QA_STAGED_BYTES")
    return {"validated":True,"batch_id":batch_id,"record_count":batch.record_count,"sha256":batch.sha256}

def validate_manifest(m):
    keys=("protocol","stream_id","batch_id","record_count","first_event_seq","last_event_seq","sha256","bytes","context_sha256","context_bytes","fixture_only")
    require(isinstance(m,dict) and set(m)==set(keys) and m["protocol"]==BATCH_PROTOCOL and m["fixture_only"] is False,"QA_REMOTE_MANIFEST_PROTOCOL")
    require(isinstance(m["stream_id"],str) and _ID.fullmatch(m["stream_id"]) and isinstance(m["sha256"],str) and _SHA.fullmatch(m["sha256"])
        and isinstance(m["context_sha256"],str) and _SHA.fullmatch(m["context_sha256"]),"QA_REMOTE_MANIFEST_HASH")
    first,last,count=m["first_event_seq"],m["last_event_seq"],m["record_count"]
    require(type(first) is int and type(last) is int and type(count) is int and 0<first<=last and 1<=count<=MAX_BATCH_RECORDS and count<=last-first+1,"QA_REMOTE_RANGE")
    require(type(m["bytes"]) is int and type(m["context_bytes"]) is int and 0<m["bytes"] and 0<m["context_bytes"] and m["bytes"]+m["context_bytes"]<=MAX_TRANSPORT_BYTES,"QA_REMOTE_SIZE")
    require(m["batch_id"]==f"{m['stream_id']}-{first}-{last}-{m['sha256'][:16]}","QA_REMOTE_BATCH_ID")
    return m

def validate_destination_history(manifest,remote_manifests):
    validate_manifest(manifest);same=False
    for other in remote_manifests:
        validate_manifest(other)
        if other["stream_id"]!=manifest["stream_id"]:continue
        if manifest["first_event_seq"]<=other["last_event_seq"] and other["first_event_seq"]<=manifest["last_event_seq"]:
            require(other==manifest,"QA_REMOTE_EVENT_CONFLICT");same=True
    return {"same_batch_present":same,"overlapping_conflicts":0}

def _readback_bytes(path,expected,database):
    q=Path(path).resolve(strict=True)
    require(not q.samefile(Path(database)) and q.is_file() and q.stat().st_size==len(expected),"QA_READBACK_ALIAS_SIZE")
    require(q.read_bytes()==expected,"QA_READBACK_BYTES")
    return q

def _ack(path,batch_id,receipt,fixture):
    encoded=canonical(receipt).decode()
    with v1._connection(path,write=True) as conn,v1._transaction(conn,write=True):
        m=_verify(conn,fixture);row=conn.execute(f"SELECT * FROM {BATCHES} WHERE batch_id=?",(batch_id,)).fetchone()
        batch=_read_stored(conn,m,row,fixture)
        require(receipt["sha256"]==batch.sha256 and receipt["context_sha256"]==m["context_sha256"],"QA_ACK_HASH")
        if row["state"]=="acked":require(row["remote_receipt_json"]==encoded,"QA_ACK_RECEIPT_CONFLICT")
        else:conn.execute(f"UPDATE {BATCHES} SET state='acked',remote_receipt_json=? WHERE batch_id=? AND state='pending'",(encoded,batch_id))
        return _status(conn,fixture)

def validate_receipt_route(stream_id,batch_id,target,uri,revision,context_uri,context_revision,manifest_uri,manifest_revision):
    require(target=="huggingface" and revision==context_revision==manifest_revision and isinstance(revision,str) and re.fullmatch(r"[0-9a-f]{40}",revision),"QA_HF_ONLY_SAME_REVISION")
    base=f"https://huggingface.co/datasets/Thorsu/are-softwaregpu-learning/blob/{revision}/{REMOTE_PARTITION}/data/{stream_id}/"
    require(uri==base+batch_id+".jsonl" and context_uri==base+stream_id+".context.json" and manifest_uri==base+batch_id+".manifest.json",
        "QA_REMOTE_EXACT_PARTITION_REQUIRED")

def acknowledge_readback(path,batch_id,readback_path,*,target,uri,revision,private,connector_readback,context_readback_path,context_uri,context_revision,manifest_readback_path,manifest_uri,manifest_revision):
    require(private is True and connector_readback is True,"QA_PRIVATE_AUTHENTICATED_READBACK_REQUIRED")
    from .export_bridge import _validate_target
    _validate_target(target,uri,revision);_validate_target(target,context_uri,context_revision);_validate_target(target,manifest_uri,manifest_revision)
    batch=read_batch(path,batch_id);ctx=context_payload(path)
    validate_receipt_route(batch.stream_id,batch.batch_id,target,uri,revision,context_uri,context_revision,manifest_uri,manifest_revision)
    q=_readback_bytes(readback_path,batch.payload,path)
    c=_readback_bytes(context_readback_path,ctx,path)
    manifest_bytes=canonical(batch.manifest)
    m=_readback_bytes(manifest_readback_path,manifest_bytes,path)
    require(not q.samefile(c) and not q.samefile(m) and not c.samefile(m),"QA_READBACK_ROLE_ALIAS")
    receipt={"protocol":"are.worldforge.qa-export-delivery.v1","batch_id":batch_id,"sha256":batch.sha256,
             "bytes":len(batch.payload),"record_count":batch.record_count,"target":target,"uri":uri,"revision":revision,
             "private":True,"readback_verified":True,"context_sha256":digest(ctx),"context_bytes":len(ctx),
             "context_uri":context_uri,"context_revision":context_revision,
             "manifest_sha256":digest(manifest_bytes),"manifest_bytes":len(manifest_bytes),
             "manifest_uri":manifest_uri,"manifest_revision":manifest_revision,
             "provenance":"authenticated-connector-full-byte-readback","provenance_asserted_by_operator":True}
    return _ack(path,batch_id,receipt,False)

def _ack_fixture_readback(path,batch_id,report_path,context_path):
    """Test-only local byte comparison; never an authenticated remote delivery claim."""
    batch=read_batch(path,batch_id,_fixture=True);ctx=context_payload(path,_fixture=True)
    _readback_bytes(report_path,batch.payload,path);_readback_bytes(context_path,ctx,path)
    return _ack(path,batch_id,{"protocol":"are.worldforge.qa-test-local-readback.v1","batch_id":batch_id,
        "sha256":batch.sha256,"context_sha256":digest(ctx),"fixture_only":True,"remote_export":False},True)

def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("action",choices=("enable","status","promote","validate-stage"))
    p.add_argument("--db",type=Path,required=True);p.add_argument("--record",type=Path)
    p.add_argument("--policy",type=Path);p.add_argument("--approved-policy-sha256")
    p.add_argument("--output-dir",type=Path);p.add_argument("--batch-id")
    a=p.parse_args(argv)
    if a.action=="enable":result=enable(a.db)
    elif a.action=="status":result=status(a.db)
    elif a.action=="promote":
        if not all((a.record,a.policy,a.approved_policy_sha256)):p.error("promote requires exact reviewed record/policy pin")
        result=promote(a.db,admission.read_file(a.record),admission.read_file(a.policy),a.approved_policy_sha256)
    else:
        if not all((a.output_dir,a.batch_id)):p.error("validate-stage requires output-dir and batch-id")
        result=validate_staged(a.db,a.output_dir,a.batch_id)
    print(json.dumps(result,sort_keys=True,allow_nan=False))
if __name__=="__main__":main()
