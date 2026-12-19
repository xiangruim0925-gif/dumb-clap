'use strict';
const {handle}=require('../src/cloud-room');
const copy=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
function setup() {
  const docs=new Map();
  let now=0,serial=456780,conflicts=0;
  class Query {
    constructor(kind,payload) {this.kind=kind;this.payload=payload;this.filters=[];}
    eq(field,value) {this.filters.push({field,op:'eq',value});return this;}
    lt(field,value) {this.filters.push({field,op:'lt',value});return this;}
    matches(doc) {return this.filters.every(f=>f.op==='eq'?doc[f.field]===f.value:doc[f.field]<f.value);}
    async execute() {
      await Promise.resolve();
      const hits=[...docs.values()].filter(doc=>this.matches(doc));
      if(this.kind==='select')return {data:copy(hits),error:null};
      if(this.kind==='update') {
        for(const doc of hits)docs.set(doc.id,{...copy(this.payload),id:doc.id});
        if(!hits.length)conflicts++;
        return {data:copy(hits.map(doc=>({id:doc.id}))),error:null};
      }
      for(const doc of hits)docs.delete(doc.id);
      if(!hits.length)conflicts++;
      return {data:copy(hits.map(doc=>({id:doc.id}))),error:null};
    }
    select() {return this;}
    async maybeSingle() {
      const result=await this.execute();
      return {data:result.data[0]||null,error:null};
    }
    then(resolve,reject) {return this.execute().then(resolve,reject);}
  }
  const table={
    select(){return new Query('select');},
    async insert(row) {
      await Promise.resolve();
      if(docs.has(row.id))return {error:{code:'23505'}};
      docs.set(row.id,copy(row));
      return {error:null};
    },
    update(row){return new Query('update',row);},
    delete(){return new Query('delete');}
  };
  const send=(id,op,args={})=>handle(table,{id,op,code:'456781',...args},()=>now,()=>String(++serial));
  return {table,docs,send,advance:n=>now+=n,conflicts:()=>conflicts};
}
module.exports={setup};
