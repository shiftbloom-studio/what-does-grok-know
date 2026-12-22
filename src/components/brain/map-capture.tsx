"use client";

import { useThree } from "@react-three/fiber";
import { type RefObject, useEffect } from "react";
import * as THREE from "three";
import type { BrainNode } from "@/lib/types/visualization";
import { CARD_HEIGHT, MAP_WIDTH, type MapCapture } from "@/lib/visualization/share-card";

export type CaptureMap = () => MapCapture;

/** Rendered at twice the size of the card and scaled down, for smooth edges. */
const SCALE = 2;

/**
 * Hands out a function that takes a still of the scene from the current camera angle. It draws
 * one extra frame and copies it before the browser clears it, so the canvas does not need
 * `preserveDrawingBuffer`, which would slow down every frame.
 */
export function MapCaptureSource({
  nodes,
  captureRef,
}: {
  nodes: BrainNode[];
  captureRef: RefObject<CaptureMap | null>;
}) {
  const get = useThree((state) => state.get);

  useEffect(() => {
    captureRef.current = () => {
      const { gl, scene, camera } = get();
      const cardCamera = (camera as THREE.PerspectiveCamera).clone();
      cardCamera.aspect = MAP_WIDTH / CARD_HEIGHT;
      cardCamera.updateProjectionMatrix();
      cardCamera.updateMatrixWorld();

      const screenSize = gl.getSize(new THREE.Vector2());
      const pixelRatio = gl.getPixelRatio();
      const image = document.createElement("canvas");
      image.width = MAP_WIDTH * SCALE;
      image.height = CARD_HEIGHT * SCALE;
      try {
        gl.setPixelRatio(1);
        gl.setSize(image.width, image.height, false);
        gl.render(scene, cardCamera);
        image.getContext("2d")?.drawImage(gl.domElement, 0, 0);
      } finally {
        gl.setPixelRatio(pixelRatio);
        gl.setSize(screenSize.x, screenSize.y, false);
        gl.render(scene, camera);
      }

      const position = new THREE.Vector3();
      // Card pixels per unit of size at distance 1 from the camera.
      const pixels = CARD_HEIGHT / 2 / Math.tan(THREE.MathUtils.degToRad(cardCamera.fov / 2));
      const points = nodes.flatMap(({ title, messageCount, size, position: [x, y, z] }) => {
        position.set(x, y, z).applyMatrix4(cardCamera.matrixWorldInverse);
        const radius = (size * pixels) / -position.z;
        position.applyMatrix4(cardCamera.projectionMatrix);
        if (Math.abs(position.x) > 1 || Math.abs(position.y) > 1 || Math.abs(position.z) > 1) {
          return [];
        }
        return {
          title,
          messageCount,
          x: ((position.x + 1) / 2) * MAP_WIDTH,
          y: ((1 - position.y) / 2) * CARD_HEIGHT,
          radius,
        };
      });
      return { image, points };
    };
    return () => {
      captureRef.current = null;
    };
  }, [get, nodes, captureRef]);

  return null;
}
