"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

interface Celebration3DProps {
  active: boolean;
}

const PARTICLE_COUNT = 200;
const HAVEN_COLORS = [
  0x0076b8, 0x1d3e73, 0xf88a30, 0x007cc2, 0xffcf33,
  0x80bde0, 0xffbb13, 0x4ac5bc, 0xe0004d, 0xc0e8ff,
];

interface Particle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  rotationSpeed: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

export default function Celebration3D({ active }: Celebration3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    particles: Particle[];
    animId: number;
    startTime: number;
  } | null>(null);

  useEffect(() => {
    if (!active || !containerRef.current) return;

    const container = containerRef.current;
    const width = window.innerWidth;
    const height = window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 100);
    camera.position.z = 20;

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(5, 10, 7);
    scene.add(dirLight);

    const geometries = [
      new THREE.BoxGeometry(0.3, 0.3, 0.3),
      new THREE.OctahedronGeometry(0.2),
      new THREE.TetrahedronGeometry(0.25),
      new THREE.CylinderGeometry(0, 0.2, 0.4, 4),
      new THREE.PlaneGeometry(0.4, 0.15),
    ];

    const particles: Particle[] = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const color = HAVEN_COLORS[Math.floor(Math.random() * HAVEN_COLORS.length)];
      const material = new THREE.MeshPhongMaterial({
        color,
        shininess: 80,
        side: THREE.DoubleSide,
      });
      const geo = geometries[Math.floor(Math.random() * geometries.length)];
      const mesh = new THREE.Mesh(geo, material);

      const angle = Math.random() * Math.PI * 2;
      const upForce = 8 + Math.random() * 12;
      const spread = 3 + Math.random() * 8;

      mesh.position.set(
        (Math.random() - 0.5) * 4,
        -2 + Math.random() * 2,
        (Math.random() - 0.5) * 6
      );

      const velocity = new THREE.Vector3(
        Math.cos(angle) * spread,
        upForce,
        Math.sin(angle) * spread * 0.5
      );

      const rotationSpeed = new THREE.Vector3(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10
      );

      const maxLife = 2.5 + Math.random() * 2;

      scene.add(mesh);
      particles.push({
        mesh,
        velocity,
        rotationSpeed,
        life: 0,
        maxLife,
        gravity: 12 + Math.random() * 6,
      });
    }

    const startTime = performance.now();
    sceneRef.current = { scene, camera, renderer, particles, animId: 0, startTime };

    const animate = () => {
      const now = performance.now();
      const elapsed = (now - startTime) / 1000;
      const dt = Math.min(1 / 30, 1 / 60);

      let allDead = true;
      for (const p of particles) {
        p.life += dt;
        if (p.life > p.maxLife) {
          p.mesh.visible = false;
          continue;
        }
        allDead = false;

        p.velocity.y -= p.gravity * dt;
        p.velocity.x *= 0.995;
        p.velocity.z *= 0.995;

        p.mesh.position.add(p.velocity.clone().multiplyScalar(dt));
        p.mesh.rotation.x += p.rotationSpeed.x * dt;
        p.mesh.rotation.y += p.rotationSpeed.y * dt;
        p.mesh.rotation.z += p.rotationSpeed.z * dt;

        const fadeStart = p.maxLife * 0.6;
        if (p.life > fadeStart) {
          const fade = 1 - (p.life - fadeStart) / (p.maxLife - fadeStart);
          (p.mesh.material as THREE.MeshPhongMaterial).opacity = fade;
          (p.mesh.material as THREE.MeshPhongMaterial).transparent = true;
        }

        const scale = p.life < 0.1 ? p.life / 0.1 : 1;
        p.mesh.scale.setScalar(scale);
      }

      renderer.render(scene, camera);

      if (!allDead && elapsed < 5) {
        sceneRef.current!.animId = requestAnimationFrame(animate);
      } else {
        cleanup();
      }
    };

    const cleanup = () => {
      if (sceneRef.current) {
        cancelAnimationFrame(sceneRef.current.animId);
        for (const p of sceneRef.current.particles) {
          scene.remove(p.mesh);
          p.mesh.geometry.dispose();
          (p.mesh.material as THREE.Material).dispose();
        }
        renderer.dispose();
        if (container.contains(renderer.domElement)) {
          container.removeChild(renderer.domElement);
        }
        sceneRef.current = null;
      }
    };

    sceneRef.current.animId = requestAnimationFrame(animate);

    return cleanup;
  }, [active]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-40 pointer-events-none"
      aria-hidden="true"
    />
  );
}
