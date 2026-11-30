"""Prueba de regresión del importador/clonador híbrido GLB. Uso: python3 pruebas/clonador.py"""
import asyncio, json, os, struct, subprocess, sys, time
from playwright.async_api import async_playwright

ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSET=os.path.join(ROOT,"assets","gonkoken.glb")
OUT="/tmp/dino_clone_test.glb"

async def main():
    if not os.path.isfile(ASSET):
        raise SystemExit("Falta assets/gonkoken.glb")
    server=subprocess.Popen([sys.executable,"-m","http.server","8771","-d",ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        await asyncio.sleep(1)
        async with async_playwright() as p:
            browser=await p.chromium.launch(args=["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
            page=await browser.new_page(viewport={"width":1365,"height":900},accept_downloads=True);page.set_default_timeout(120000)
            errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)));page.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
            await page.goto("http://127.0.0.1:8771/index.html")
            await page.wait_for_function("window.__ok&&window.DINO_CLONER",timeout=60000)
            tech = await page.evaluate("""async () => {
              const c = DINO_CLONER.clone.technologyCore;
              const manifest = c.manifest();
              const ik = c.solveFABRIK([[0,0,0],[1,0,0],[2,0,0]],[1,1,0]);
              const T = LAB.THREE; const g = new T.BufferGeometry();
              g.setAttribute("position", new T.Float32BufferAttribute([0,0,0, 1,0,0, 0,1,0],3));
              g.setIndex([0,1,2]);
              const seeds=[{id:"root",position:[0,0,0]},{id:"head",position:[0,1,0]}];
              const skin = c.voxelHeatDiffusion(g,seeds,{iterations:8});
              const plan=await DINO_CLONER.clone.runTechnologyPlan([{technology:"fabrikIK",args:{points:[[0,0,0],[1,0,0],[2,0,0]],target:[1,1,0]}},{technology:"voxelHeatDiffusion",args:{geometry:g,seeds,options:{iterations:8}}}]);
              return {names:Object.keys(manifest),adapters:Array.from(c.adapters.keys()),ikError:ik.error,ikConverged:ik.converged,weights:skin.skinWeight.length,joints:skin.joints,planCompleted:plan.completed,planFailed:plan.failed,clonePlanAvailable:typeof DINO_CLONER.clone.runCloneTechnologyPlan==="function"};
            }""")
            assert len(tech["names"]) == 12 and len(tech["adapters"]) >= 12, tech
            assert tech["ikConverged"] and tech["ikError"] < 1e-3, tech
            assert tech["weights"] == 12 and len(tech["joints"]) == 2, tech
            assert tech["planCompleted"] == 2 and tech["planFailed"] == 0 and tech["clonePlanAvailable"], tech
            await page.get_by_role("button",name="🧬 Clonador GLB").click()
            await page.locator("#cw-file").set_input_files(ASSET)
            await page.locator("#cw-import").click()
            await page.wait_for_timeout(2000)
            print("IMPORT STATUS:", await page.locator(".cw-status").inner_text())
            print("IMPORT BUTTON DISABLED:", await page.locator("#cw-generate").is_disabled())
            assert not await page.locator("#cw-generate").is_disabled(), "generate button remained disabled after import"
            meta=await page.evaluate("DINO_CLONER.clone.sourceMetadata")
            DINO_LANDMARKS = await page.evaluate("DINO_CLONER.clone.landmarks")
            assert meta["sha256"] and meta["bones"]>0 and meta["textureCount"]>0,meta
            await page.locator("#cw-generate").click()
            await page.wait_for_function("DINO_CLONER.clone.cloneMetadata!==null",timeout=60000)
            result=await page.evaluate("DINO_CLONER.clone.cloneMetadata")
            assert result["sourceHash"]==meta["sha256"]
            assert result["bones"]>0
            assert result["segmentation"]["sampledVertices"]>0
            assert result["fidelity"]["positionGeometryPreserved"] is True,result["fidelity"]
            assert max(result["fidelity"]["dimensions"]["relativeError"].values())<1e-6
            assert result["jawRig"]["bonesAdded"]>0 or result["jawRig"]["existingJawRigs"]>0 or not result["rig"].get("preserved",False)
            assert any(item["id"] == "head" for item in DINO_LANDMARKS)
            assert await page.evaluate("DINO_CLONER.clone.source.visible===false && DINO_CLONER.clone.work.visible===true")
            assert await page.locator("#cw-anim option").count() >= 1
            assert await page.evaluate("DINO_CLONER.clone.helpers.parent===LAB.sc")
            async with page.expect_download(timeout=180000) as download:
                await page.locator("#cw-export").click(timeout=120000)
            file=await download.value
            await file.save_as(OUT)
            export_report=await page.evaluate("DINO_CLONER.clone.cloneReport.export")
            assert export_report["optimized"] is True,export_report
            assert os.path.getsize(OUT)>100000
            await page.locator("#cw-file").set_input_files(OUT)
            await page.locator("#cw-import").click()
            await page.wait_for_function("!document.querySelector('#cw-generate').disabled",timeout=30000)
            roundtrip=await page.evaluate("DINO_CLONER.clone.sourceMetadata")
            assert roundtrip["meshes"]>0 and roundtrip["bones"]>0
            print("ROUNDTRIP: OK",roundtrip["meshes"],"mallas",roundtrip["bones"],"huesos")
            print("IMPORT: OK",meta["sha256"],"mallas",meta["meshes"],"huesos",meta["bones"])
            print("CLON: OK",result["profile"]["family"],"segmentación",result["segmentation"]["sampledVertices"],"clips",result["generatedClips"])
            print("EXPORT: OK",os.path.getsize(OUT),"bytes")

            # GLTF externo mínimo: valida recursos asociados y rig automático de malla estática.
            fixture_dir="/tmp/dino_external_gltf";os.makedirs(fixture_dir,exist_ok=True)
            positions=[-1,0,-1, 1,0,-1, 0,1,0, 0,0,1]
            indices=[0,1,2, 0,2,3, 0,3,1, 1,3,2]
            binary=struct.pack("<12f",*positions)+struct.pack("<12H",*indices)
            bin_path=os.path.join(fixture_dir,"fixture.bin")
            gltf_path=os.path.join(fixture_dir,"fixture.gltf")
            with open(bin_path,"wb") as h:h.write(binary)
            fixture={"asset":{"version":"2.0"},"scene":0,"scenes":[{"nodes":[0]}],"nodes":[{"mesh":0}],
              "meshes":[{"primitives":[{"attributes":{"POSITION":0},"indices":1}]}],
              "buffers":[{"uri":"fixture.bin","byteLength":len(binary)}],
              "bufferViews":[{"buffer":0,"byteOffset":0,"byteLength":48,"target":34962},{"buffer":0,"byteOffset":48,"byteLength":24,"target":34963}],
              "accessors":[{"bufferView":0,"componentType":5126,"count":4,"type":"VEC3","min":[-1,0,-1],"max":[1,1,1]},{"bufferView":1,"componentType":5123,"count":12,"type":"SCALAR"}]}
            with open(gltf_path,"w",encoding="utf-8") as h:json.dump(fixture,h)
            await page.locator("#cw-file").set_input_files(gltf_path)
            await page.locator("#cw-deps").set_input_files(bin_path)
            await page.locator("#cw-import").click()
            await page.wait_for_function("!document.querySelector('#cw-generate').disabled",timeout=30000)
            ext=await page.evaluate("DINO_CLONER.clone.sourceMetadata")
            assert ext["meshes"]==1 and len(ext["dependencies"])==1,ext
            await page.locator("#cw-generate").click()
            await page.wait_for_function("DINO_CLONER.clone.cloneMetadata!==null",timeout=30000)
            static_clone=await page.evaluate("DINO_CLONER.clone.cloneMetadata")
            assert static_clone["rig"]["generatedRigs"]==1,static_clone["rig"]
            assert static_clone["bones"]>=10,static_clone["bones"]
            count_bones="(()=>{let n=0;DINO_CLONER.clone.work.traverse(o=>{if(o.isBone)n++});return n})()"
            base_bones=await page.evaluate(count_bones)
            await page.locator("#cw-add").click()
            added_bones=await page.evaluate(count_bones)
            assert added_bones>base_bones,(base_bones,added_bones)
            weighted_custom=await page.evaluate("(()=>{const lm=DINO_CLONER.clone.landmarks.find(x=>x.custom);let n=0;DINO_CLONER.clone.work.traverse(m=>{if(!m.isSkinnedMesh)return;const bi=m.skeleton.bones.findIndex(b=>b.userData.landmarkId===lm.id);const si=m.geometry.attributes.skinIndex,sw=m.geometry.attributes.skinWeight;if(bi<0||!si||!sw)return;for(let i=0;i<si.count;i++)for(let j=0;j<4;j++)if(si.array[i*4+j]===bi&&sw.array[i*4+j]>0)n++;});return n})()")
            assert weighted_custom>0,weighted_custom
            await page.locator("#cw-undo").click()
            assert await page.evaluate(count_bones)==base_bones
            await page.locator("#cw-redo").click()
            assert await page.evaluate(count_bones)>base_bones
            custom_id=await page.locator("#cw-landmark option").last.get_attribute("value")
            await page.locator("#cw-landmark").select_option(custom_id)
            await page.locator("#cw-delete").click()
            assert await page.evaluate(count_bones)==base_bones
            print("GLTF EXTERNO + RIG ESTÁTICO + EDICIÓN/UNDO DE HUESOS: OK",base_bones,"huesos")
            print("ERRORES:",errors)
            if errors: raise AssertionError(errors)
            await browser.close()
    finally:
        server.terminate()
        server.wait(timeout=5)

if __name__=="__main__":
    asyncio.run(main())
