import * as THREE from "./libs/three.module.js";
import { GLTFLoader } from "./libs/GLTFLoader.js";
import { VRButton } from "./libs/VRButton.js"; // You’ll need to download VRButton.js from Three.js examples/jsm/webxr/VRButton.js

/* =========================
   SCENE & CAMERA
========================= */
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf0f0f0);

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 0, 3);
camera.lookAt(0, 0, 0);

/* =========================
   RENDERER
========================= */
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.xr.enabled = true; // Enable XR
document.body.appendChild(renderer.domElement);

// Add VR button
document.body.appendChild(VRButton.createButton(renderer));

/* =========================
   LIGHTING
========================= */
scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
dirLight.position.set(5, 5, 5);
scene.add(dirLight);

/* =========================
   MODEL GROUP
========================= */
const modelGroup = new THREE.Group();
scene.add(modelGroup);
scene.add(new THREE.AxesHelper(1));

/* =========================
   ROTATION & ZOOM VARIABLES
========================= */
let isDragging = false;
let lastX = 0;
let lastY = 0;
const ROTATION_SPEED = 0.005;
const MIN_SCALE = 0.2;
const MAX_SCALE = 3;

/* =========================
   FILE UPLOAD HANDLER
========================= */
const loader = new GLTFLoader();
let currentModel = null;

const fileInput = document.getElementById("fileInput");
const clearBtn = document.getElementById("clearBtn");

fileInput.addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (!file) return;

  const url = URL.createObjectURL(file);

  loader.load(url,
    (gltf) => {
      if (currentModel) modelGroup.remove(currentModel);

      currentModel = gltf.scene;

      // Center model
      const box = new THREE.Box3().setFromObject(currentModel);
      const center = box.getCenter(new THREE.Vector3());
      currentModel.position.sub(center);

      // Scale model to fit view
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      const scale = 1.5 / maxDim;
      currentModel.scale.setScalar(scale);

      modelGroup.add(currentModel);
      console.log("Model loaded:", file.name, box, size);
    },
    undefined,
    (error) => console.error("Failed to load GLTF:", error)
  );
});

clearBtn.addEventListener("click", () => {
  if (currentModel) {
    modelGroup.remove(currentModel);
    currentModel = null;
  }
});

/* =========================
   MOUSE / TOUCH ROTATION
========================= */
function rotateModel(deltaX, deltaY) {
  const qX = new THREE.Quaternion();
  const qY = new THREE.Quaternion();
  qY.setFromAxisAngle(new THREE.Vector3(0, 1, 0), deltaX * ROTATION_SPEED);
  qX.setFromAxisAngle(new THREE.Vector3(1, 0, 0), deltaY * ROTATION_SPEED);
  modelGroup.quaternion.premultiply(qY);
  modelGroup.quaternion.premultiply(qX);
}

// Mouse
window.addEventListener("mousedown", e => {
  isDragging = true; lastX = e.clientX; lastY = e.clientY;
});
window.addEventListener("mousemove", e => {
  if (!isDragging) return;
  const deltaX = e.clientX - lastX;
  const deltaY = e.clientY - lastY;
  rotateModel(deltaX, deltaY);
  lastX = e.clientX; lastY = e.clientY;
});
window.addEventListener("mouseup", () => isDragging = false);

// Touch
window.addEventListener("touchstart", e => {
  if(e.touches.length === 1){
    isDragging = true;
    lastX = e.touches[0].clientX;
    lastY = e.touches[0].clientY;
  }
});
window.addEventListener("touchmove", e => {
  if(!isDragging || e.touches.length !== 1) return;
  const deltaX = e.touches[0].clientX - lastX;
  const deltaY = e.touches[0].clientY - lastY;
  rotateModel(deltaX, deltaY);
  lastX = e.touches[0].clientX;
  lastY = e.touches[0].clientY;
});
window.addEventListener("touchend", () => isDragging = false);

/* =========================
   ZOOM (MOUSE & PINCH)
========================= */
// Mouse wheel
window.addEventListener("wheel", e => {
  e.preventDefault();
  const factor = 1 + e.deltaY * -0.001;
  modelGroup.scale.multiplyScalar(factor);
  modelGroup.scale.x = Math.min(MAX_SCALE, Math.max(MIN_SCALE, modelGroup.scale.x));
  modelGroup.scale.y = Math.min(MAX_SCALE, Math.max(MIN_SCALE, modelGroup.scale.y));
  modelGroup.scale.z = Math.min(MAX_SCALE, Math.max(MIN_SCALE, modelGroup.scale.z));
}, {passive:false});

// Pinch zoom (for mobile)
let lastDistance = 0;
window.addEventListener("touchmove", e => {
  if(e.touches.length === 2){
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const distance = Math.sqrt(dx*dx + dy*dy);
    if(lastDistance){
      const factor = 1 + (distance - lastDistance) * 0.002;
      modelGroup.scale.multiplyScalar(factor);
      modelGroup.scale.x = Math.min(MAX_SCALE, Math.max(MIN_SCALE, modelGroup.scale.x));
      modelGroup.scale.y = Math.min(MAX_SCALE, Math.max(MIN_SCALE, modelGroup.scale.y));
      modelGroup.scale.z = Math.min(MAX_SCALE, Math.max(MIN_SCALE, modelGroup.scale.z));
    }
    lastDistance = distance;
  }
});
window.addEventListener("touchend", e => {
  if(e.touches.length < 2) lastDistance = 0;
});

/* =========================
   ANIMATION LOOP
========================= */
function animate() {
  renderer.setAnimationLoop(() => {
    renderer.render(scene, camera);
  });
}
animate();

/* =========================
   WINDOW RESIZE
========================= */
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
