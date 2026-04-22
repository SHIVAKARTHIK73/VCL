export function createGestureController({
  tubes,
  getHandWorldPosition,
  checkTubeOverFlask,
  hand1,
  hand2,
  handsDetected,
  onPourStart,
  onPourStop,
  onTubeSelect,
  onTubeRelease
}) {

  let activeTube = null;

  function resetAll() {
    if (activeTube && activeTube.userData.isPouring && onPourStop) {
      onPourStop(activeTube);
    }
    
    tubes.forEach((tube) => {
      if (tube.userData.initialPosition) {
        tube.position.lerp(tube.userData.initialPosition, 0.2);
      }
      tube.userData.shouldPour = false;
      tube.userData.shouldTilt = false;
      tube.userData.isPouring = false;
    });

    activeTube = null;
  }

  function update() {
    const handPos = getHandWorldPosition();

    const hand1Closed = typeof hand1 === 'function' ? hand1().closed : hand1.closed;
    const hand2Closed = typeof hand2 === 'function' ? hand2().closed : hand2.closed;

    if (!activeTube && hand1Closed) {
      let closest = null;
      let minDist = Infinity;

      tubes.forEach((tube) => {
        const dist = tube.position.distanceTo(handPos);
        if (dist < 6 && dist < minDist) {
          closest = tube;
          minDist = dist;
        }
      });

      if (closest) {
        activeTube = closest;
        if (onTubeSelect) onTubeSelect(activeTube);
        console.log("✅ Picked tube:", activeTube.userData.chemical);
      }
    }

    if (activeTube && !hand1Closed) {
      console.log("✋ Releasing tube");
      if (activeTube.userData.isPouring && onPourStop) {
        onPourStop(activeTube);
      }
      activeTube.userData.shouldPour = false;
      activeTube.userData.shouldTilt = false;
      activeTube.userData.isPouring = false;
      if (onTubeRelease) onTubeRelease(activeTube);
      activeTube = null;
    }

    if (activeTube) {
      activeTube.position.lerp(handPos, 0.4);
      
      if (hand2Closed && !activeTube.userData.isPouring) {
        console.log("🔥🔥🔥 STARTING POUR!");
        activeTube.userData.shouldPour = true;
        activeTube.userData.shouldTilt = true;
        activeTube.userData.isPouring = true;
        if (onPourStart) onPourStart(activeTube);
      }
      else if (!hand2Closed && activeTube.userData.isPouring) {
        console.log("⏹️ STOPPING POUR");
        activeTube.userData.shouldPour = false;
        activeTube.userData.shouldTilt = false;
        activeTube.userData.isPouring = false;
        if (onPourStop) onPourStop(activeTube);
      }
    }

    tubes.forEach((tube) => {
      if (tube !== activeTube && tube.userData.initialPosition) {
        tube.position.lerp(tube.userData.initialPosition, 0.15);
      }
    });
  }

  return { update, getActiveTube: () => activeTube };
}