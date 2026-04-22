// uiController.js
export function initUI({ flask, liquidSystem, setFlaskFillLevel }) {
  
  // 🎯 EMPTY FLASK BUTTON (Styled to match existing HUD)
  const emptyBtn = document.createElement("div");
  
  Object.assign(emptyBtn.style, {
    position: "fixed",
    bottom: "80px",
    right: "20px",
    background: "rgba(0, 0, 0, 0.85)",
    color: "#f87171",
    padding: "12px 20px",
    borderRadius: "10px",
    fontFamily: "monospace",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "pointer",
    zIndex: "100",
    borderLeft: "4px solid #f87171",
    boxShadow: "0 0 20px rgba(0, 0, 0, 0.5)",
    backdropFilter: "blur(5px)",
    transition: "all 0.2s ease"
  });
  
  emptyBtn.innerText = "🧹 Empty Flask";
  
  // Add hover effect
  emptyBtn.onmouseenter = () => {
    emptyBtn.style.transform = "scale(1.02)";
    emptyBtn.style.boxShadow = "0 0 25px rgba(248, 113, 113, 0.3)";
  };
  
  emptyBtn.onmouseleave = () => {
    emptyBtn.style.transform = "scale(1)";
    emptyBtn.style.boxShadow = "0 0 20px rgba(0, 0, 0, 0.5)";
  };
  
  document.body.appendChild(emptyBtn);
  
  // 🎯 BUTTON FUNCTIONALITY
  emptyBtn.onclick = () => {
    console.log("🧹 Emptying flask...");
    
    // 1. Reset liquid system
    if (liquidSystem && typeof liquidSystem.reset === 'function') {
      liquidSystem.reset();
    } else {
      console.error("LiquidSystem.reset() not found!");
      // Fallback manual reset
      if (liquidSystem) {
        liquidSystem.currentFillLevel = 0;
        liquidSystem.targetFillLevel = 0;
        liquidSystem.liquidContents = [];
        if (liquidSystem._liquidMesh) {
          liquidSystem._liquidMesh.visible = false;
        }
        if (liquidSystem._applyClipPlane) {
          liquidSystem._applyClipPlane();
        }
      }
    }
    
    // 2. Reset UI fill level display
    if (setFlaskFillLevel) {
      setFlaskFillLevel(0);
    }
    
    // 3. Clear flask contents tracking (if exists in main.js)
    if (window.flaskContentsGlobal) {
      window.flaskContentsGlobal.length = 0;
    }
    
    // 4. Reset any tube "added" flags so chemicals can be re-added
    if (window.tubesGlobal) {
      window.tubesGlobal.forEach(tube => {
        if (tube.userData) {
          tube.userData.added = false;
        }
      });
    }
    
    // 5. Show feedback
    emptyBtn.style.backgroundColor = "rgba(248, 113, 113, 0.2)";
    setTimeout(() => {
      emptyBtn.style.backgroundColor = "rgba(0, 0, 0, 0.85)";
    }, 200);
    
    console.log("✅ Flask emptied!");
  };
  
  // Optional: Add keyboard shortcut (E key to empty)
  window.addEventListener("keydown", (e) => {
    if (e.key === "e" || e.key === "E") {
      emptyBtn.click();
      e.preventDefault();
    }
  });
  
  return { emptyBtn };
}