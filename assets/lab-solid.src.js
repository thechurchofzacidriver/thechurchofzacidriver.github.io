/* The lab's emblem: a dodecahedron. Subjects keep a face each; the other faces
   let branch names appear one after another. Data: /trilab-3d/stats.json.
   Build: npx esbuild lab-solid.src.js --bundle --minify --format=esm --outfile=lab-solid.js */
import{WebGLRenderer,Scene,PerspectiveCamera,Group,Mesh,MeshBasicMaterial,BufferGeometry,Float32BufferAttribute,CanvasTexture,DodecahedronGeometry,EdgesGeometry,LineSegments,LineBasicMaterial,Vector2,Vector3,Raycaster,Quaternion,SRGBColorSpace,Points,PointsMaterial}from'three';
const FALLBACK={subjects:[{id:'math',fa:'ریاضی',c:'#b06bff'},{id:'phys',fa:'فیزیک',c:'#38c8ff'},{id:'chem',fa:'شیمی',c:'#3fe0a0'},{id:'astro',fa:'نجوم',c:'#ffb454'}],branches:[]};
const SIGN={math:'∑',phys:'⚛︎',chem:'⚗︎',astro:'☉'};

/* the twelve pentagons, each with an "up" direction for its lettering */
function faces(radius){
  const g=new DodecahedronGeometry(radius).toNonIndexed(),p=g.attributes.position,list=[];
  for(let i=0;i<p.count;i+=3){const v=[0,1,2].map(k=>new Vector3().fromBufferAttribute(p,i+k)),n=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize();
    let f=list.find(f=>f.n.dot(n)>.99);if(!f)list.push(f={n,v:[]});for(const q of v)if(!f.v.some(u=>u.distanceTo(q)<1e-4))f.v.push(q)}
  for(const f of list){f.c=f.v.reduce((a,v)=>a.add(v),new Vector3()).divideScalar(f.v.length);
    f.up=f.v.reduce((a,v)=>v.y>a.y?v:a,f.v[0]).clone().sub(f.c).normalize();const x=f.up.clone().cross(f.n);
    f.v.sort((a,b)=>Math.atan2(a.clone().sub(f.c).dot(f.up),a.clone().sub(f.c).dot(x))-Math.atan2(b.clone().sub(f.c).dot(f.up),b.clone().sub(f.c).dot(x)));f.x=x}
  return list;
}
function paint(cv,item,alpha){
  const c=cv.getContext('2d'),S=cv.width;c.clearRect(0,0,S,S);
  const g=c.createRadialGradient(S/2,S/2,S*.05,S/2,S/2,S*.55);g.addColorStop(0,item.c+(item.main?'cc':'55'));g.addColorStop(1,item.c+(item.main?'55':'1a'));
  c.fillStyle='#0f1726';c.fillRect(0,0,S,S);c.fillStyle=g;c.fillRect(0,0,S,S);
  c.globalAlpha=alpha;c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.direction='rtl';
  const fit=(text,size,y,w)=>{let s=size;do{c.font=`800 ${s}px V, Tahoma, sans-serif`;s-=2}while(c.measureText(text).width>w&&s>14);c.fillText(text,S/2,y)};
  if(item.main){fit(item.sign,S*.24,S*.39,S*.6);fit(item.fa,S*.15,S*.63,S*.64)}else fit(item.fa,S*.12,S*.5,S*.66);
  c.globalAlpha=1;
}

export function mount(box,data,opts={}){
  const d=data&&data.subjects?data:FALLBACK,renderer=new WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:!!opts.still});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.outputColorSpace=SRGBColorSpace;
  const scene=new Scene(),camera=new PerspectiveCamera(32,1,.1,50),solid=new Group();camera.position.z=8.7;scene.add(solid);
  const colour=Object.fromEntries(d.subjects.map(s=>[s.id,s.c]));
  const subjects=d.subjects.slice(0,12).map(s=>({main:true,fa:s.fa,c:s.c,sign:SIGN[s.id]||s.fa[0],url:s.id}));
  /* take branches from each subject in turn, so neighbouring faces differ */
  const groups=d.subjects.map(s=>d.branches.filter(b=>b.s===s.id)),branches=[];
  for(let i=0;groups.some(g=>g[i]);i++)for(const g of groups)if(g[i])branches.push({fa:g[i].fa,c:colour[g[i].s]||'#8a93b8',url:g[i].s});
  const all=faces(2);let next=0;
  /* spread the subjects: take faces that are far from one another first */
  /* the first subject starts on the face that looks at the reader */
  solid.rotation.set(.32,-.35,0);const toward=f=>f.n.clone().applyQuaternion(solid.quaternion).z;
  const order=[all.reduce((a,f)=>toward(f)>toward(a)?f:a,all[0])];
  while(order.length<all.length)order.push(all.filter(f=>!order.includes(f)).reduce((best,f)=>{const s=Math.max(...order.map(o=>o.n.dot(f.n)));return!best||s<best.s?{f,s}:best},null).f);
  order.forEach((f,i)=>{
    const pos=[],uv=[],R=f.v[0].distanceTo(f.c);
    f.v.forEach((v,k)=>{for(const q of[f.c,v,f.v[(k+1)%5]]){pos.push(q.x,q.y,q.z);const r=q.clone().sub(f.c);uv.push(.5+r.dot(f.x)/(2*R),.5+r.dot(f.up)/(2*R))}});
    const geo=new BufferGeometry();geo.setAttribute('position',new Float32BufferAttribute(pos,3));geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
    const cv=document.createElement('canvas');cv.width=cv.height=320;
    f.item=subjects[i]||branches[next++%Math.max(1,branches.length)]||subjects[i%subjects.length];f.cv=cv;paint(cv,f.item,1);
    f.tex=new CanvasTexture(cv);f.tex.colorSpace=SRGBColorSpace;f.tex.anisotropy=4;f.fixed=i<subjects.length;f.age=0;
    f.mesh=new Mesh(geo,new MeshBasicMaterial({map:f.tex,transparent:true,opacity:.96}));f.mesh.userData.f=f;solid.add(f.mesh);
  });
  solid.add(new LineSegments(new EdgesGeometry(new DodecahedronGeometry(2.008)),new LineBasicMaterial({color:'#cfe0ff',transparent:true,opacity:.75})));
  const dust=[];for(let i=0;i<90;i++){const v=new Vector3().randomDirection().multiplyScalar(2.5+Math.random()*.9);dust.push(v.x,v.y,v.z)}
  const dg=new BufferGeometry();dg.setAttribute('position',new Float32BufferAttribute(dust,3));const stars=new Points(dg,new PointsMaterial({size:.035,color:'#cfe0ff',transparent:true,opacity:.55}));scene.add(stars);
  box.append(renderer.domElement);Object.assign(renderer.domElement.style,{width:'100%',height:'100%',display:'block',touchAction:'pan-y',cursor:'grab'});
  const size=()=>{const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.render(scene,camera)};
  size();
  if(opts.still){renderer.render(scene,camera);return}
  new ResizeObserver(size).observe(box);
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches,el=renderer.domElement,ray=new Raycaster(),axis=new Vector3(),q=new Quaternion();
  let drag=null,vx=calm?0:.0035,vy=0,visible=true,last=0,clock=0;
  const turn=(dx,dy)=>{axis.set(0,1,0);solid.quaternion.premultiply(q.setFromAxisAngle(axis,dx));axis.set(1,0,0);solid.quaternion.premultiply(q.setFromAxisAngle(axis,dy))};
  const hit=e=>{const r=el.getBoundingClientRect();ray.setFromCamera(new Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);return ray.intersectObjects(all.map(f=>f.mesh))[0]?.object.userData.f};
  el.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,moved:0};el.setPointerCapture(e.pointerId);vx=vy=0;el.style.cursor='grabbing'});
  el.addEventListener('pointermove',e=>{if(!drag)return;const dx=(e.clientX-drag.x)*.008,dy=(e.clientY-drag.y)*.008;drag.x=e.clientX;drag.y=e.clientY;drag.moved+=Math.abs(dx)+Math.abs(dy);turn(dx,dy);vx=dx*.4;vy=dy*.4;if(!visible)return;renderer.render(scene,camera)});
  el.addEventListener('pointerup',e=>{const tap=drag&&drag.moved<.06;drag=null;el.style.cursor='grab';if(tap){const f=hit(e);if(f)opts.open?.(f.item.url)}});
  el.addEventListener('pointercancel',()=>{drag=null});
  new IntersectionObserver(es=>{visible=es[0].isIntersecting}).observe(box);
  const centre=new Vector3();
  renderer.setAnimationLoop(t=>{
    const dt=Math.min(.05,(t-last)/1000||0);last=t;if(!visible||document.hidden)return;clock+=dt;
    if(!drag){turn(vx,vy);vy*=.95;if(!calm)vx+=(.0035-vx)*.02;else vx*=.95}
    stars.rotation.y+=calm?0:dt*.03;
    /* a branch face changes its name while it is turned away, then the new name appears */
    for(const f of all){if(f.fixed||branches.length<=all.length-subjects.length)continue;
      const facing=centre.copy(f.n).applyQuaternion(solid.quaternion).z;
      if(facing<-.3&&!f.pending&&clock>2){f.item=branches[next++%branches.length];f.pending=true;f.age=0;paint(f.cv,f.item,0);f.tex.needsUpdate=true}
      else if(f.pending&&facing>.15){f.age=Math.min(1,f.age+dt*.9);paint(f.cv,f.item,f.age);f.tex.needsUpdate=true;if(f.age>=1)f.pending=false}}
    renderer.render(scene,camera);
  });
}
