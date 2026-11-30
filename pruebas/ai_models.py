"""Browser inference smoke test for real MobileSAM and DINOv2 ONNX weights."""
import asyncio, os, subprocess, sys
from playwright.async_api import async_playwright

ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

async def main():
    server=subprocess.Popen([sys.executable,"-m","http.server","8773","-d",ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        await asyncio.sleep(1)
        async with async_playwright() as p:
            browser=await p.chromium.launch(args=["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
            page=await browser.new_page(viewport={"width":900,"height":700})
            page.set_default_timeout(600000)
            errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            await page.goto("http://127.0.0.1:8773/index.html")
            await page.wait_for_function("window.__ok&&window.DINO_CLONER",timeout=60000)
            result=await page.evaluate("""async()=>{
              const core=DINO_CLONER.clone.technologyCore;
              const T=LAB.THREE,mesh=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial());
              await core.buildMeshBVH(mesh);
              const ray=new T.Raycaster(new T.Vector3(0,0,3),new T.Vector3(0,0,-1));
              const bvhHits=ray.intersectObject(mesh).length;
              if(!mesh.geometry.boundsTree||bvhHits<1)throw new Error("BVH acelerado no interceptó la malla");
              const canvas=document.createElement("canvas");canvas.width=320;canvas.height=240;
              const ctx=canvas.getContext("2d");ctx.fillStyle="#202020";ctx.fillRect(0,0,320,240);
              ctx.fillStyle="#e8e8e8";ctx.beginPath();ctx.ellipse(160,120,75,42,0,0,Math.PI*2);ctx.fill();
              ctx.beginPath();ctx.arc(220,95,28,0,Math.PI*2);ctx.fill();
              const dino=await core.loadDinoV2({dtype:"q4",device:"wasm"});
              const features=await core.extractDinoV2Features(canvas);
              if(!features?.data?.length||features.data.length!==384||features.dims[1]!==384)throw new Error("DINOv2 no devolvió descriptor global 384D");
              const sam=await core.loadMobileSAM();
              const mask=await core.segmentImageWithMobileSAM(canvas,{points:[{x:160,y:120}]});
              if(!mask?.mask?.length||mask.width!==320||mask.height!==240)throw new Error("MobileSAM no devolvió máscara de tamaño original");
              return {bvhHits,dinoState:dino.state,dinoDims:features.dims,dinoFeatures:features.data.length,mobileState:sam.state,maskPixels:mask.mask.reduce((n,x)=>n+(x>0),0),bbox:mask.bbox,score:mask.score};
            }""")
            assert result["dinoFeatures"]>0 and result["mobileState"]=="model-loaded",result
            assert result["maskPixels"]>0 and result["bbox"] is not None,result
            assert not errors,errors
            print("AI MODELS: OK",result)
            await browser.close()
    finally:
        server.terminate()
        server.wait(timeout=5)

if __name__=="__main__":
    asyncio.run(main())
