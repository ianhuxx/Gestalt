'use strict';
// A user can prepare one file online and load it in any instance before a
// performance. Never execute bytes from a pack until ALL hashes have matched.
const TrackerPack=(()=>{
    const root='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/';
    const manifest=[
        ['module',root+'vision_bundle.mjs','text/javascript',137735,'40f4123dfcd75cfa58add046919cc6f52fde66f009ff582997c09ba54c6ba27c'],
        ['loader',root+'wasm/vision_wasm_internal.js','text/javascript',204284,'4a97e2520ba506c680ecd6ba6acfb146888afa0e2746d57f205352bc6ebb82eb'],
        ['binary',root+'wasm/vision_wasm_internal.wasm','application/wasm',9574032,'f00ec4731faa23b3e714d00e88d4d10e2df5c0a427d3a2b4ae6e3526fdd14ef7'],
        ['model','https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task','application/octet-stream',7819105,'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1']
    ];
    const size=manifest.reduce((n,x)=>n+x[3],0);
    let urls=null;
    function clear(){
        if(urls)Object.values(urls).forEach(x=>URL.revokeObjectURL(x));
        urls=null;
    }
    async function verify(file){
        if(file.size!==size)throw Error('Wrong tracker size. Prepare a new copy with this version.');
        if(!globalThis.crypto?.subtle)throw Error('Use a secure browser window to verify this file.');
        let offset=0;
        const parts={};
        for(const [key,,mime,length,hash] of manifest){
            const part=file.slice(offset,offset+length,mime);
            const digest=await crypto.subtle.digest('SHA-256',await part.arrayBuffer());
            const actual=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
            if(actual!==hash)throw Error('Tracker verification failed for '+key+'. Prepare a new copy.');
            parts[key]=part;offset+=length;
        }
        return parts;
    }
    async function install(file){
        const parts=await verify(file);
        clear();
        urls=Object.fromEntries(Object.entries(parts).map(([key,part])=>[key,URL.createObjectURL(part)]));
        return urls;
    }
    async function prepare(progress=()=>{}){
        const files=[];
        for(const [key,url] of manifest){
            progress('Preparing '+key+' · '+(files.length+1)+' / 4');
            const response=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(45000)});
            if(!response.ok)throw Error('Cannot load '+key+' · Check internet access.');
            files.push(await response.blob());
        }
        return new Blob(files,{type:'application/octet-stream'});
    }
    return {install,prepare,clear,size,get urls(){return urls}};
})();
if(typeof module!=='undefined')module.exports=TrackerPack;
