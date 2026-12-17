'use strict';
// Align an offline stereo bounce with the first video frame. Never open a mic.
const Bounce=(()=>{
    const rate=48000, block=960;
    function plane(data,start,count){
        const samples=new Float32Array(count);
        const from=Math.max(0,start),to=Math.min(data.length,start+count);
        if(to>from)samples.set(data.subarray(from,to),from-start);
        return samples;
    }
    async function encode(file,seconds,offsetMs=0,cancelled=()=>false){
        if(!globalThis.AudioEncoder||!globalThis.AudioData||!globalThis.OfflineAudioContext)
            throw Error('Use a browser with WebCodecs Opus support, or remove the mix.');
        if(!Number.isFinite(offsetMs)||Math.abs(offsetMs)>300000)
            throw Error('Set audio offset between −300000 and 300000 ms.');
        if(file.size>128*1024*1024)throw Error('Trim your mix to 128 MB or less.');
        const config={codec:'opus',numberOfChannels:2,sampleRate:rate,bitrate:192000,opus:{frameDuration:20000}};
        if(!(await AudioEncoder.isConfigSupported(config)).supported)
            throw Error('Opus unavailable. Remove the mix to render silent video.');
        const ctx=new OfflineAudioContext(2,1,rate);
        const audio=await ctx.decodeAudioData(await file.arrayBuffer()).catch(()=>{throw Error('Cannot read mix. Try a stereo PCM WAV file.')});
        if(audio.numberOfChannels>2)throw Error('Choose a mono or stereo bounce.');
        const length=Math.round(seconds*rate),shift=Math.round(offsetMs*rate/1000);
        if(shift>=length||shift+audio.length<=0)throw Error('The mix falls outside the video. Change the offset.');
        const left=audio.getChannelData(0),right=audio.numberOfChannels===2?audio.getChannelData(1):left;
        let problem,head;
        const packets=[];
        const encoder=new AudioEncoder({
            output(chunk,meta){
                const desc=meta?.decoderConfig?.description;
                if(desc)head=new Uint8Array(desc).slice();
                const bytes=new Uint8Array(chunk.byteLength);
                chunk.copyTo(bytes);
                packets.push({timestamp:packets.length*20000,bytes});
            },error(e){problem=e}
        });
        try{
            encoder.configure(config);
            // Allow one extra packet for codec lookahead. Trim after reading OpusHead.
            for(let i=0;i<length+block;i+=block){
                if(cancelled())throw Error('Render cancelled.');
                if(problem)throw problem;
                const data=new Float32Array(block*2),n=Math.max(0,Math.min(block,length-i));
                data.set(plane(left,i-shift,n));
                data.set(plane(right,i-shift,n),block);
                const chunk=new AudioData({format:'f32-planar',numberOfChannels:2,sampleRate:rate,
                    numberOfFrames:block,timestamp:i/block*20000,data});
                try{encoder.encode(chunk)}finally{chunk.close()}
                while(encoder.encodeQueueSize>16&&!problem&&!cancelled())
                    await new Promise(done=>setTimeout(done,2));
            }
            await encoder.flush();
            if(problem)throw problem;
        }finally{if(encoder.state!=='closed')encoder.close()}
        if(!head||head.length<19||new TextDecoder().decode(head.subarray(0,8))!=='OpusHead'||head[9]!==2)
            throw Error('Opus header unavailable. Try another browser or remove the mix.');
        const pre=head[10]+256*head[11],needed=Math.ceil((length+pre)/block);
        if(packets.length<needed)throw Error('Incomplete audio. Try a shorter mix.');
        packets.length=needed;
        const ns=n=>Math.round(n*1e9/rate);
        return {packets,head,delay:ns(pre),trim:ns(needed*block-pre-length)};
    }
    return {encode,plane};
})();
if(typeof module!=='undefined')module.exports=Bounce;
