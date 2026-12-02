import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const GENESIS='0'.repeat(64);
const LEDGER_SCHEMA='CRYPTIC-CCPP-LEDGER/1';

function canonical(value){
  if(Array.isArray(value)) return '['+value.map(canonical).join(',')+']';
  if(value&&typeof value==='object'){
    return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
  }
  if(typeof value==='number'&&!Number.isFinite(value)) throw new TypeError('non_finite_number');
  return JSON.stringify(value);
}
function sha256(value){
  return createHash('sha256').update(typeof value==='string'?value:canonical(value),'utf8').digest('hex');
}

export function evaluateInverseAdmission(evidence={}){
  const gates={
    B:evidence?.bijectivity_proven===true,
    P:evidence?.parameters_preserved===true,
    D:evidence?.dependencies_preserved===true,
    V:evidence?.round_trip_verified===true
  };
  const admitted=Object.values(gates).every(Boolean);
  return {policy:'ADMIT(F^-1)=B AND P AND D AND V',
    status:admitted?'ADMITTED':'HELD',gates,
    passed:Object.values(gates).filter(Boolean).length,required:4,
    execution_authorized:admitted};
}

export async function verifyCCPPLedger(filePath){
  let source;
  try{source=await readFile(filePath,'utf8');}
  catch(error){
    if(error?.code==='ENOENT') return {present:false,valid:false,records:0,
      invalid_line:null,reason:'ledger_not_found',tail_hash:GENESIS};
    throw error;
  }
  let previous=GENESIS,records=0,miningEvents=0;
  const lines=source.split(/\r?\n/);
  for(let i=0;i<lines.length;i++){
    if(!lines[i].trim()) continue;
    try{
      const row=JSON.parse(lines[i]);
      if(!row||typeof row!=='object'||Array.isArray(row)) throw new Error('record_invalid');
      const supplied=row.record_hash;
      const body={...row}; delete body.record_hash;
      if(body.schema!==LEDGER_SCHEMA) throw new Error('schema_invalid');
      if(body.sequence!==records) throw new Error('sequence_invalid');
      if(body.previous_hash!==previous) throw new Error('chain_link_invalid');
      if(typeof supplied!=='string'||!/^[a-f0-9]{64}$/.test(supplied)) throw new Error('record_hash_invalid');
      if(sha256(body)!==supplied) throw new Error('record_hash_mismatch');
      const event=body.event;
      if(!event||typeof event!=='object'||Array.isArray(event)) throw new Error('event_invalid');
      if(['CRYPTIC-CCPP-MINING-ADMISSION/1','CRYPTIC-CCPP-POOL-ADMISSION/1'].includes(event.schema)){
        miningEvents++;
        if(event.consent_granted!==true||event.authorized!==true) throw new Error('mining_authorization_invalid');
        if(event.schema==='CRYPTIC-CCPP-MINING-ADMISSION/1'&&event.receipt_verified!==true) throw new Error('mining_receipt_unverified');
        if(event.schema==='CRYPTIC-CCPP-POOL-ADMISSION/1'&&(!/^[a-f0-9]{64}$/.test(event.proof_hash||'')||!event.share_id)) throw new Error('pool_admission_evidence_invalid');
      }
      previous=supplied; records++;
    }catch(error){
      return {present:true,valid:false,records,invalid_line:i+1,
        reason:String(error?.message||'record_invalid'),tail_hash:previous};
    }
  }
  return {present:true,valid:true,records,mining_events,invalid_line:null,
    reason:null,tail_hash:previous};
}
