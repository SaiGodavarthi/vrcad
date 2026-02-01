import * as THREE from "./libs/three.module.js";
import { GLTFLoader } from "./libs/GLTFLoader.js";
import { VRButton } from "./libs/VRButton.js";

/* =========================
   SCENE
========================= */
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf2f2f2);

/* =========================
   CAMERA (ADRENO SAFE)
========================= */
const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.01,
  50
);
camera.position.set(0, 0, 2.5);
camera.lookAt(0, 0, 0);

/* =========================
   RENDERER (ANDROID SAFE)
========================= */
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  precision: "mediump"
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.xr.enabled = true;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.physicallyCorrectLights = false;
document.body.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer));

/* =========================
   LIGHTING (SIMPLE)
========================= */
scene.add(new THREE.AmbientLight(0xffffff, 0.9));
const dirLight = new THREE.DirectionalLight(0xffffff, 0.6);
dirLight.position.set(5, 5, 5);
scene.add(dirLight);

/* =========================
   MODEL GROUP
========================= */
const modelGroup = new THREE.Group();
scene.add(modelGroup);

let currentModel = null;

/* =========================
   INPUT STATE
========================= */
let dragging = false;
let lastX = 0;
let lastY = 0;
const ROT_SPEED = 0.005;
const MIN_SCALE = 0.2;
const MAX_SCALE = 3;

/* =========================
   ROTATION (QUATERNION)
========================= */
function rotateModel(dx, dy) {
  const qy = new THREE.Quaternion();
  const qx = new THREE.Quaternion();

  qy.setFromAxisAngle(new THREE.Vector3(0, 1, 0), dx * ROT_SPEED);
  qx.setFromAxisAngle(new THREE.Vector3(1, 0, 0), dy * ROT_SPEED);

  modelGroup.quaternion.premultiply(qy);
  modelGroup.quaternion.premultiply(qx);
}

/* =========================
   MOUSE INPUT
========================= */
window.addEventListener("mousedown", (e) => {
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
});
window.addEventListener("mousemove", (e) => {
  if (!dragging) return;
  rotateModel(e.clientX - lastX, e.clientY - lastY);
  lastX = e.clientX;
  lastY = e.clientY;
});
window.addEventListener("mouseup", () => dragging = false);

/* =========================
   TOUCH INPUT
========================= */
window.addEventListener("touchstart", (e) => {
  if (e.touches.length === 1) {
    dragging = true;
    lastX = e.touches[0].clientX;
    lastY = e.touches[0].clientY;
  }
});
window.addEventListener("touchmove", (e) => {
  if (!dragging || e.touches.length !== 1) return;
  rotateModel(
    e.touches[0].clientX - lastX,
    e.touches[0].clientY - lastY
  );
  lastX = e.touches[0].clientX;
  lastY = e.touches[0].clientY;
});
window.addEventListener("touchend", () => dragging = false);

/* =========================
   ZOOM
========================= */
window.addEventListener("wheel", (e) => {
  e.preventDefault();
  modelGroup.scale.multiplyScalar(1 + e.deltaY * -0.001);
  modelGroup.scale.clampScalar(MIN_SCALE, MAX_SCALE);
}, { passive: false });

let lastPinch = 0;
window.addEventListener("touchmove", (e) => {
  if (e.touches.length === 2) {
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (lastPinch) {
      modelGroup.scale.multiplyScalar(1 + (dist - lastPinch) * 0.002);
      modelGroup.scale.clampScalar(MIN_SCALE, MAX_SCALE);
    }
    lastPinch = dist;
  }
});
window.addEventListener("touchend", () => lastPinch = 0);

/* =========================
   FILE LOADING (GLB SAFE)
========================= */
const loader = new GLTFLoader();
const fileInput = document.getElementById("fileInput");
const clearBtn = document.getElementById("clearBtn");

fileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    loader.parse(reader.result, "", (gltf) => {

      if (currentModel) modelGroup.remove(currentModel);
      currentModel = gltf.scene;

      // HARD OVERRIDE MATERIALS (CRITICAL FOR ADRENO)
      currentModel.traverse((child) => {
        if (child.isMesh) {
          child.material = new THREE.MeshStandardMaterial({
            color: 0xcccccc,
            metalness: 0.1,
            roughness: 0.8
          });
          child.geometry.computeVertexNormals();
          child.geometry.computeBoundingSphere();
        }
      });

      // CENTER + SCALE
      const box = new THREE.Box3().setFromObject(currentModel);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());

      currentModel.position.sub(center);

      const maxDim = Math.max(size.x, size.y, size.z);
      currentModel.scale.setScalar(1.2 / maxDim);

      modelGroup.rotation.set(0, 0, 0);
      modelGroup.scale.set(1, 1, 1);

      modelGroup.add(currentModel);
      console.log("Loaded:", file.name);
    });
  };
  reader.readAsArrayBuffer(file);
});

clearBtn.addEventListener("click", () => {
  if (currentModel) {
    modelGroup.remove(currentModel);
    currentModel = null;
  }
});

/* =========================
   RENDER LOOP
========================= */
renderer.setAnimationLoop(() => {
  renderer.render(scene, camera);
});

/* =========================
   RESIZE
========================= */
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
