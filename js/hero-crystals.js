/* Original quartz study. Local Three.js; no catalog or customer data access. */
const media = document.querySelector('#hero-media');
const button = document.querySelector('#motion-toggle');
const canvas = document.querySelector('#crystal-canvas');
const preference = matchMedia('(prefers-reduced-motion: reduce)');
let paused = preference.matches, visible = false, started = false, draw, resize;
let frame = 0, previous = 0, elapsed = 0;
function active() { return visible && !document.hidden && !document.querySelector('#home').hidden && !paused; }
function tick(now) {
  frame = 0;
  if (!active() || !draw) { previous = 0; return; }
  if (!previous || now - previous >= 1000 / 30) {
    elapsed += previous ? Math.min((now - previous) / 1000, .1) : 0;
    previous = now;
    draw(elapsed);
  }
  frame = requestAnimationFrame(tick);
}
function sync() {
  button.innerHTML = paused ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 10 7-10 7Z"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg>';
  button.title = paused ? 'Play crystal animation' : 'Pause crystal animation';
  button.setAttribute('aria-label', paused ? 'Play crystal animation' : 'Pause crystal animation');
  button.setAttribute('aria-pressed', String(paused));
  if (active() && draw && !frame) frame = requestAnimationFrame(tick);
  if (!active()) { cancelAnimationFrame(frame); frame = 0; previous = 0; }
}
async function init() {
  if (started) return;
  started = true;
  try {
    const T = await import('./vendor/three/three.module.min.js');
    const renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: false, powerPreference: 'low-power'});
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setClearColor('#102c26');
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(34, 1, .1, 100);
    camera.position.set(0, .15, 9);
    const studio = new T.Scene();
    studio.background = new T.Color('#182923');
    function softbox(x,y,z,w,h,color,power) {
      const panel = new T.Mesh(new T.PlaneGeometry(w,h), new T.MeshBasicMaterial({color, side:T.DoubleSide}));
      panel.material.color.multiplyScalar(power);
      panel.position.set(x,y,z); panel.lookAt(0,0,0); studio.add(panel);
    }
    softbox(-4,3,2,2,7,'#f0fff4',5);
    softbox(4,1,0,1,8,'#92bcb0',4);
    softbox(0,5,-3,5,2,'#fff0cd',4);
    softbox(-1,-3,3,4,1,'#74988b',1.5);
    softbox(2,2,5,.2,6,'#ffffff',8);
    softbox(-3,0,-4,.3,5,'#d3ebd9',6);
    const generator = new T.PMREMGenerator(renderer);
    const environment = generator.fromScene(studio, .06);
    scene.environment = environment.texture;
    generator.dispose();
    scene.add(new T.HemisphereLight('#c9e5dc','#16382d',.25));
    const light = new T.DirectionalLight('#fff1d8',.8); light.position.set(-3,4,5); scene.add(light);
    function quartz(radius,length) {
      const vertices = [];
      const corners=Array.from({length:6},(_,i)=>[Math.cos(i*Math.PI/3)*radius,Math.sin(i*Math.PI/3)*radius]);
      const cross=[];
      corners.forEach((point,i)=>{for(const j of [(i+5)%6,(i+1)%6])cross.push([point[0]*.9+corners[j][0]*.1,point[1]*.9+corners[j][1]*.1]);});
      const ring=(i,y,scale)=>[cross[i][0]*scale,y,cross[i][1]*scale];
      const triangle=(a,b,c)=>vertices.push(...a,...c,...b);
      for(let i=0;i<12;i++) {
        const j=(i+1)%12,a=ring(i,-length*.43,.86),b=ring(j,-length*.43,.86),c=ring(j,length*.24,1),d=ring(i,length*.24,1);
        triangle(a,b,d);triangle(b,c,d);
        triangle(d,c,[radius*.12,length*.57,0]);
        triangle(b,a,[0,-length*.57,0]);
      }
      const geo=new T.BufferGeometry(); geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3)); geo.computeVertexNormals();
      return geo;
    }
    const group = new T.Group(); scene.add(group);
    const material = new T.MeshPhysicalMaterial({color:'#e3f1eb',metalness:.05,roughness:.035,transmission:.82,thickness:1.1,ior:1.54,envMapIntensity:2.5,clearcoat:1,clearcoatRoughness:.04,attenuationColor:new T.Color('#82ad9d'),attenuationDistance:4,flatShading:true});
    const specs=[{r:.67,l:3.2,x:0,y:.2,z:0,tilt:-.43},{r:.4,l:2.05,x:-1.22,y:-.57,z:.2,tilt:.34},{r:.32,l:1.7,x:1.08,y:-.75,z:-.15,tilt:-.65}];
    const crystals=specs.map((s,i)=>{
      const mesh=new T.Mesh(quartz(s.r,s.l),material);mesh.position.set(s.x,s.y,s.z);mesh.rotation.set(.22+i*.13,.3+i,.0+s.tilt);group.add(mesh);
      const edges = new T.LineSegments(new T.EdgesGeometry(mesh.geometry),new T.LineBasicMaterial({color:'#d7f5e7',transparent:true,opacity:.13}));mesh.add(edges);
      // A restrained inner fracture catches light through the transparent body.
      const inner=new T.Mesh(quartz(s.r*.55,s.l*.74),new T.MeshPhysicalMaterial({color:'#d6e6dd',roughness:.24,transparent:true,opacity:.16,side:T.DoubleSide,depthWrite:false}));
      inner.rotation.set(.035,.12,.045);mesh.add(inner);
      return mesh;
    });
    resize=()=>{const {width,height}=media.getBoundingClientRect();if(!width||!height)return;renderer.setSize(width,height,false);camera.aspect=width/height;camera.position.z=camera.aspect<1?10.6:8.7;camera.updateProjectionMatrix();draw?.(elapsed);};
    draw=t=>{group.rotation.y=Math.sin(t*.16)*.2;group.rotation.z=Math.sin(t*.12)*.035;crystals.forEach((m,i)=>{m.rotation.y=t*.16*(i===1?-1:1)+i*.8;m.position.y=specs[i].y+Math.sin(t*.6+i*1.8)*.1;});renderer.render(scene,camera);canvas.dataset.motionTime=t.toFixed(2);};
    new ResizeObserver(resize).observe(media);
    resize(); media.classList.add('is-ready'); button.hidden=false; sync();
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(frame);frame=0;draw=null;media.classList.remove('is-ready');button.hidden=true;});
  } catch { media.classList.remove('is-ready');button.hidden=true; }
}
button.addEventListener('click',()=>{paused=!paused;sync();});
preference.addEventListener('change',()=>{paused=preference.matches;sync();});
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)init();sync();},{threshold:.05}).observe(media);
document.addEventListener('visibilitychange',sync);
window.addEventListener('tara:viewchange',()=>{resize?.();sync();});
