import * as THREE from "./libs/three.module.js";
import { GLTFLoader } from "./libs/GLTFLoader.js";

/* =========================
   SCENE
========================= */
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf0f0f0);

/* =========================
   CAMERA (FIXED)
========================= */
const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 0, 3);
camera.lookAt(0, 0, 0);

/* =========================
   RENDERER + XR
========================= */
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.xr.enabled = true;
document.body.appendChild(renderer.domElement);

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

// Optional debug axes
scene.add(new THREE.AxesHelper(1));

/* =========================
   ROTATION + ZOOM STATE
========================= */
let isDragging = false;
let lastX = 0;
let lastY = 0;

const ROTATION_SPEED = 0.005;
const MIN_SCALE = 0.2;
const MAX_SCALE = 3;

/* =========================
   ROTATION HELPERS (QUATERNION)
========================= */
function rotateModel(deltaX, deltaY) {
  const qY = new THREE.Quaternion();
  const qX = new THREE.Quaternion();

  qY.setFromAxisAngle(new THREE.Vector3(0, 1, 0), deltaX * ROTATION_SPEED);
  qX.setFromAxisAngle(new THREE.Vector3(1, 0, 0), deltaY * ROTATION_SPEED);

  modelGroup.quaternion.premultiply(qY);
  modelGroup.quaternion.premultiply(qX);
}

/* =========================
   MOUSE ROTATION
========================= */
window.addEventListener("mousedown", (e) => {
  isDragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
});

window.addEventListener("mousemove", (e) => {
  if (!isDragging) return;

  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;

  rotateModel(dx, dy);

  lastX = e.clientX;
  lastY = e.clientY;
});

window.addEventListener("mouseup", () => {
  isDragging = false;
});

/* =========================
   TOUCH ROTATION (MOBILE)
========================= */
window.addEventListener("touchstart", (e) => {
  if (e.touches.length === 1) {
    isDragging = true;
    lastX = e.touches[0].clientX;
    lastY = e.touches[0].clientY;
  }
});

window.addEventListener("touchmove", (e) => {
  if (!isDragging || e.touches.length !== 1) return;

  const dx = e.touches[0].clientX - lastX;
  const dy = e.touches[0].clientY - lastY;

  rotateModel(dx, dy);

  lastX = e.touches[0].clientX;
  lastY = e.touches[0].clientY;
});

window.addEventListener("touchend", () => {
  isDragging = false;
});

/* =========================
   ZOOM (MOUSE + PINCH)
========================= */
window.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();

    const factor = 1 + e.deltaY * -0.001;
    modelGroup.scale.multiplyScalar(factor);

    modelGroup.scale.clampScalar(MIN_SCALE, MAX_SCALE);
  },
  { passive: false }
);

let lastPinchDistance = 0;

window.addEventListener("touchmove", (e) => {
  if (e.touches.length === 2) {
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (lastPinchDistance !== 0) {
      const factor = 1 + (distance - lastPinchDistance) * 0.002;
      modelGroup.scale.multiplyScalar(factor);
      modelGroup.scale.clampScalar(MIN_SCALE, MAX_SCALE);
    }

    lastPinchDistance = distance;
  }
});

window.addEventListener("touchend", () => {
  lastPinchDistance = 0;
});

/* =========================
   FILE UPLOAD (MOBILE-SAFE)
========================= */
const loader = new GLTFLoader();
let currentModel = null;

const fileInput = document.getElementById("fileInput");
const clearBtn = document.getElementById("clearBtn");

fileInput.addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = (e) => {
    const data = e.target.result;

    loader.parse(
      data,
      "",
      (gltf) => {
        if (currentModel) {
          modelGroup.remove(currentModel);
        }

        currentModel = gltf.scene;

        // Center model
        const box = new THREE.Box3().setFromObject(currentModel);
        const center = box.getCenter(new THREE.Vector3());
        currentModel.position.sub(center);

        // Scale to view
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = 1.5 / maxDim;
        currentModel.scale.setScalar(scale);

        modelGroup.add(currentModel);
        console.log("Loaded model:", file.name);
      },
      (err) => {
        console.error("GLTF parse error:", err);
      }
    );
  };

  if (file.name.toLowerCase().endsWith(".glb")) {
    reader.readAsArrayBuffer(file);
  } else {
    reader.readAsText(file);
  }
});

clearBtn.addEventListener("click", () => {
  if (currentModel) {
    modelGroup.remove(currentModel);
    currentModel = null;
  }
});

/* =========================
   RENDER LOOP (XR-SAFE)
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
