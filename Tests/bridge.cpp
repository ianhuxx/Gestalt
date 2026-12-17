#include "Bridge.h"
#include <iostream>
int main(){
    using namespace gestalt;
    Frame f;
    const auto coords="5000,5000,0,10000,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1,10000,-1,0,0,0";
    if(!parseMotion(coords,f)||f.values[0]!=5000||f.values[33]!=-1)return 1;
    if(parseMotion("42,0",f)||parseMotion("5000,5000,0,10000,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,1,1,1,1,1,1,1,10000,-1,0,0,0",f))return 2;
    auto config=std::make_shared<ControllerState>();
    Bridge b(config);const auto page=b.open();
    if(page.isEmpty())return 3;
    const auto host=page.fromFirstOccurrenceOf("//",false,false).upToFirstOccurrenceOf("/",false,false);
    const int port=host.fromLastOccurrenceOf(":",false,false).getIntValue();
    const auto path=page.fromFirstOccurrenceOf(host,false,false).upToFirstOccurrenceOf("index.html",false,false);
    if(path.length()!=34)return 4;
    const auto request=[&](juce::String req,juce::String payload={}){
        juce::StreamingSocket s;
        if(!s.connect("127.0.0.1",port,1200))return juce::String();
        req+=" HTTP/1.1\r\nHost: "+host+"\r\nOrigin: http://"+host+"\r\nContent-Length: "+juce::String(int(payload.getNumBytesAsUTF8()))+"\r\nConnection: close\r\n\r\n"+payload;
        s.write(req.toRawUTF8(),int(req.getNumBytesAsUTF8()));
        std::string body;char buf[4096];
        while(s.waitUntilReady(true,1200)>0){
            int n=s.read(buf,4096,false);
            if(n<=0)break;
            body.append(buf,(size_t)n);
        }
        return juce::String::fromUTF8(body.data(),int(body.size()));
    };
    if(!request("GET "+path+"index.html").contains("</html>"))return 5;
    if(!request("POST "+path+"motion?"+coords).startsWith("HTTP/1.1 204"))return 6;
    if(b.snapshot().values[0]!=5000)return 7;
    if(!request("POST /invalid/motion?"+juce::String(coords)).startsWith("HTTP/1.1 404"))return 8;
    const juce::String route="%7B%22version%22%3A1%7D";
    if(!request("POST "+path+"profile",route).startsWith("HTTP/1.1 200"))return 9;
    if(!request("GET "+path+"profile").endsWith(route)||config->read()!=route)return 10;
    if(!config->changed.load())return 11;
    std::array<float,32> v{};v[0]=.25f;v[31]=1;b.publish(v);
    if(!request("GET "+path+"rack").contains("\r\n\r\n2500,0,"))return 12;
    std::cout<<"Bridge handshake passed\n";return 0;
}
