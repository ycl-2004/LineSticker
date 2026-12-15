(function () {
  "use strict";

  const STICKER_CONFIGS = Object.freeze({
    8: Object.freeze({ columns: 2, rows: 4, imageWidth: 512, imageHeight: 1024, cellSize: 256 }),
    16: Object.freeze({ columns: 4, rows: 4, imageWidth: 1024, imageHeight: 1024, cellSize: 256 }),
    24: Object.freeze({ columns: 4, rows: 6, imageWidth: 1024, imageHeight: 1536, cellSize: 256 }),
    40: Object.freeze({ columns: 5, rows: 8, imageWidth: 1280, imageHeight: 2048, cellSize: 256 })
  });

  const SOURCE_RESOLUTION_OPTIONS = Object.freeze({
    standard: Object.freeze({ scale: 1, label: "標準", description: "256 px／格" }),
    high: Object.freeze({ scale: 2, label: "高清", description: "512 px／格" }),
    master: Object.freeze({ scale: 4, label: "主檔", description: "1024 px／格" })
  });

  const EXPORT_PRESETS = Object.freeze({
    line: Object.freeze({ scale: 1, maxWidth: 370, maxHeight: 320, label: "LINE", lineCompliant: true }),
    original: Object.freeze({ scale: 1, maxWidth: Infinity, maxHeight: Infinity, label: "原尺寸", lineCompliant: false }),
    hd: Object.freeze({ scale: 2, maxWidth: 1480, maxHeight: 1280, label: "2× HD", lineCompliant: false })
  });

  const DEFAULT_STICKER_PHRASES = Object.freeze([
    "安安👋",
    "揪咪😉",
    "可以！",
    "OK啦～",
    "水喔！",
    "收！",
    "好欸！",
    "等等我～",
    "快到了！",
    "好想睡🥱",
    "餓爆！",
    "開工！",
    "收工！",
    "撐一下！",
    "太扯了！",
    "有喔～",
    "先醬～",
    "掰掰👋",
    "明天見！",
    "放假去～",
    "出發！",
    "回家！",
    "爽啦！",
    "繼續衝！",
    "辛苦了！",
    "沒問題！",
    "謝謝你♡",
    "收到收到！",
    "抱抱你～",
    "好期待！",
    "我來了！",
    "等等喔～",
    "加油加油！",
    "太棒了！",
    "笑死🤣",
    "早安呀！",
    "晚安囉～",
    "下次見！",
    "讚讚讚！",
    "請多指教！"
  ]);

  const DEFAULT_STICKER_COUNT = 24;
  const MAX_STICKER_WIDTH = 370;
  const MAX_STICKER_HEIGHT = 320;
  const MAX_STICKER_BYTES = 1024 * 1024;
  const CELL_SAFE_MARGIN = 1;
  const TRIM_SAFETY_MARGIN = 10;
  const ALPHA_THRESHOLD = 8;
  const RATIO_TOLERANCE = 0.15;
  const LOW_RESOLUTION_CELL_SIZE = 96;
  const MIN_GRID_CELL_SIZE = 32;
  const GRID_LINE_HIT_DISTANCE = 18;
  const SEAM_AUTO_ALIGN_RADIUS_RATIO = 0.28;
  const SEAM_LOCAL_SEARCH_RADIUS = 7;
  const SEAM_SCORE_THRESHOLD = 0.32;
  const SEAM_SCORE_PROMINENCE = 0.12;
  const SEAM_MAX_BAND_RATIO = 0.45;
  const SEAM_EXTRA_PADDING = 0;
  // 真正的分隔線兩側是背景；內容黑色外框的抗鋸齒灰邊，緊貼的一側是深色線條。
  const SEAM_EDGE_INK_RATIO = 0.5;
  const SEAM_EDGE_INK_REACH = 3;
  const INK_BRIGHTNESS_MAX = 110;
  const BACKGROUND_CANDIDATE_DISTANCE = 112;
  const BACKGROUND_FULL_ALPHA_DISTANCE = 180;
  // 外緣出現第二種中性色且佔一定比例時，視為 AI 畫出來的灰白棋盤格（假透明）。
  const BACKGROUND_SECONDARY_MIN_DISTANCE = 18;
  const BACKGROUND_SECONDARY_MIN_SHARE = 0.25;
  const BACKGROUND_TONE_TOLERANCE = 12;
  const OUTPUT_MARGIN = 10;
  const EDGE_FRAGMENT_MAX_SHARE = 0.02;
  const EDGE_FRAGMENT_MAX_DEPTH_RATIO = 0.06;
  const EDGE_SPECK_MAX_DEPTH = 3;
  const QUALITY_WHITE_RATIO_WARNING = 0.16;
  const QUALITY_EDGE_RATIO_WARNING = 0.06;
  const GUIDE_DOC_URL =
    "https://docs.google.com/document/d/13Cl-Zr3Vk99Xa7McNSn-I8WwA6MdVRkHs1YmG45oulQ/edit";

  const state = {
    selectedCount: DEFAULT_STICKER_COUNT,
    sourceResolution: "standard",
    exportResolution: "line",
    sourceFile: null,
    sourceImage: null,
    sourceCanvas: null,
    sourceAnalysis: null,
    sourceHasTransparency: false,
    sourceObjectUrl: null,
    gridLinesX: null,
    gridLinesY: null,
    activeGridLineLabel: "",
    removeLightBackground: true,
    autoSeamCleanup: true,
    backgroundCleanupMode: "auto",
    phraseLines: createPhraseLines(),
    stickers: [],
    isProcessing: false
  };

  const elements = {};

  document.addEventListener("DOMContentLoaded", init);

  function init() {
    cacheElements();
    elements.guideDocLink.href = GUIDE_DOC_URL;
    bindEvents();
    setStickerCount(DEFAULT_STICKER_COUNT, false);
    renderPhraseEditor();
    updateCropButton();
  }

  function cacheElements() {
    const ids = [
      "guide-doc-link",
      "open-prompt-link",
      "prompt-builder",
      "upload-zone",
      "upload-zone-title",
      "upload-zone-hint",
      "image-input",
      "file-status",
      "image-summary",
      "remove-image-button",
      "source-dimensions",
      "source-file-size",
      "source-thumbnail",
      "source-file-name",
      "source-transparency",
      "source-grid",
      "background-note",
      "remove-light-background",
      "auto-seam-cleanup",
      "cleanup-mode-note",
      "selected-count",
      "selected-grid",
      "selected-ratio",
      "recommended-image-size",
      "recommended-cell-size",
      "source-resolution-status",
      "source-resolution-note",
      "export-resolution-note",
      "crop-preview-section",
      "crop-preview-canvas",
      "preview-grid-badge",
      "grid-offset-label",
      "auto-align-grid-button",
      "reset-grid-button",
      "config-panel",
      "export-bar-label",
      "export-bar-title",
      "crop-button-label",
      "prompt-spec",
      "sticker-phrases",
      "prompt-count",
      "copy-prompt-button",
      "prompt-status",
      "generated-prompt",
      "ratio-warning",
      "crop-button",
      "progress-panel",
      "progress-text",
      "progress-count",
      "progress-bar",
      "error-message",
      "results-section",
      "results-count",
      "sticker-grid",
      "download-all-button",
      "download-all-label",
      "reset-button",
      "preview-dialog",
      "preview-title",
      "preview-image",
      "close-preview-button"
    ];

    ids.forEach(function (id) {
      elements[id.replace(/-([a-z])/g, function (_, letter) {
        return letter.toUpperCase();
      })] = document.getElementById(id);
    });

    elements.countInputs = Array.from(document.querySelectorAll('input[name="sticker-count"]'));
    elements.sourceResolutionInputs = Array.from(document.querySelectorAll('input[name="source-resolution"]'));
    elements.exportResolutionInputs = Array.from(document.querySelectorAll('input[name="export-resolution"]'));
    elements.backgroundCleanupModeInputs = Array.from(document.querySelectorAll('input[name="background-cleanup-mode"]'));
  }

  function bindEvents() {
    elements.openPromptLink.addEventListener("click", function (event) {
      event.preventDefault();
      elements.promptBuilder.open = true;
      elements.promptBuilder.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    elements.imageInput.addEventListener("change", function (event) {
      const file = event.target.files && event.target.files[0];
      if (file) {
        handleFileUpload(file);
      }
    });

    elements.countInputs.forEach(function (input) {
      input.addEventListener("change", function () {
        if (input.checked) {
          setStickerCount(Number(input.value));
        }
      });
    });

    elements.sourceResolutionInputs.forEach(function (input) {
      input.addEventListener("change", function () {
        if (input.checked) {
          setSourceResolution(input.value);
        }
      });
    });

    elements.exportResolutionInputs.forEach(function (input) {
      input.addEventListener("change", function () {
        if (input.checked) {
          setExportResolution(input.value);
        }
      });
    });

    ["dragenter", "dragover"].forEach(function (eventName) {
      elements.uploadZone.addEventListener(eventName, function (event) {
        event.preventDefault();
        elements.uploadZone.classList.add("is-dragging");
      });
    });

    ["dragleave", "drop"].forEach(function (eventName) {
      elements.uploadZone.addEventListener(eventName, function (event) {
        event.preventDefault();
        elements.uploadZone.classList.remove("is-dragging");
      });
    });

    elements.uploadZone.addEventListener("drop", function (event) {
      const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
      if (file) {
        handleFileUpload(file);
      }
    });

    elements.cropButton.addEventListener("click", function () {
      cropStickers();
    });

    elements.resetGridButton.addEventListener("click", function () {
      resetGridPosition();
    });

    elements.autoAlignGridButton.addEventListener("click", function () {
      const alignedCount = autoAlignGridLines();
      clearResultsAfterProcessingChange();
      renderCropPreview();
      elements.gridOffsetLabel.textContent = alignedCount
        ? "已自動對齊 " + alignedCount + " 條可見分隔線；仍可拖曳微調。"
        : "沒有偵測到連續分隔線，已保留目前網格。";
    });

    elements.removeImageButton.addEventListener("click", function () {
      removeSourceImage();
    });

    elements.removeLightBackground.addEventListener("change", function () {
      state.removeLightBackground = elements.removeLightBackground.checked;
      updateCleanupControls();
      clearResultsAfterProcessingChange();
      updateBackgroundNote();
    });

    elements.autoSeamCleanup.addEventListener("change", function () {
      state.autoSeamCleanup = elements.autoSeamCleanup.checked;
      clearResultsAfterProcessingChange();
      updateBackgroundNote();
    });

    elements.backgroundCleanupModeInputs.forEach(function (input) {
      input.addEventListener("change", function () {
        if (!input.checked) {
          return;
        }
        state.backgroundCleanupMode = input.value;
        elements.backgroundCleanupModeInputs.forEach(function (modeInput) {
          modeInput.closest(".cleanup-mode-option").classList.toggle("is-selected", modeInput.checked);
        });
        elements.cleanupModeNote.textContent = state.backgroundCleanupMode === "strong"
          ? "強力模式也會清除封閉白區；請預覽確認眼白與白色道具。"
          : "推薦智能模式；若文字內仍有白塊，再改用強力模式重新裁切。";
        clearResultsAfterProcessingChange();
        updateBackgroundNote();
      });
    });

    elements.cropPreviewCanvas.addEventListener("pointerdown", handleGridPointerDown);
    elements.cropPreviewCanvas.addEventListener("pointermove", handleGridPointerMove);
    elements.cropPreviewCanvas.addEventListener("pointerup", handleGridPointerUp);
    elements.cropPreviewCanvas.addEventListener("pointercancel", handleGridPointerUp);

    elements.downloadAllButton.addEventListener("click", function () {
      downloadAllStickers();
    });

    elements.stickerPhrases.addEventListener("input", syncPhraseLinesFromEditor);
    elements.copyPromptButton.addEventListener("click", copyAIPrompt);

    elements.resetButton.addEventListener("click", resetApp);
    elements.closePreviewButton.addEventListener("click", closePreview);

    elements.previewDialog.addEventListener("click", function (event) {
      if (event.target === elements.previewDialog) {
        closePreview();
      }
    });

    elements.previewDialog.addEventListener("cancel", function (event) {
      event.preventDefault();
      closePreview();
    });
  }

  function setStickerCount(count, clearResults) {
    if (!STICKER_CONFIGS[count]) {
      return;
    }

    state.selectedCount = count;
    const config = getGridConfig(count);
    const sourceSpec = getSourceImageSpec(count);

    elements.countInputs.forEach(function (input) {
      const isSelected = Number(input.value) === count;
      input.checked = isSelected;
      input.closest(".count-option").classList.toggle("is-selected", isSelected);
    });

    elements.selectedCount.textContent = count + " 張";
    elements.selectedGrid.textContent = formatGridLabel(config);
    elements.selectedRatio.textContent = formatSimplifiedRatio(config.columns, config.rows);
    elements.recommendedImageSize.textContent = sourceSpec.imageWidth + " × " + sourceSpec.imageHeight + " px";
    elements.recommendedCellSize.textContent = sourceSpec.cellSize + " × " + sourceSpec.cellSize + " px";
    elements.sourceGrid.textContent = state.sourceCanvas ? formatGridLabel(config) : "—";
    renderPhraseEditor();
    if (state.sourceCanvas) {
      initializeGridLines();
      autoAlignGridLines();
      updateBackgroundNote();
      renderCropPreview();
    }

    if (clearResults !== false && state.stickers.length > 0) {
      clearStickers();
      elements.resultsSection.hidden = true;
    }

    updateRatioWarning();
    updateResolutionUI();
    updateCropButton();
  }

  function createPhraseLines() {
    return DEFAULT_STICKER_PHRASES.concat(Array(40 - DEFAULT_STICKER_PHRASES.length).fill(""));
  }

  function renderPhraseEditor() {
    if (!elements.stickerPhrases) {
      return;
    }

    elements.stickerPhrases.value = state.phraseLines.slice(0, state.selectedCount).join("\n");
    updatePromptUI();
  }

  function syncPhraseLinesFromEditor() {
    const lines = elements.stickerPhrases.value.split(/\r?\n/).slice(0, state.selectedCount);
    for (let index = 0; index < state.selectedCount; index += 1) {
      state.phraseLines[index] = (lines[index] || "").trim();
    }
    updatePromptUI();
  }

  function getCurrentPhrases() {
    return state.phraseLines.slice(0, state.selectedCount).map(function (phrase) {
      return phrase.trim();
    });
  }

  function updatePromptUI() {
    if (!elements.promptCount) {
      return;
    }

    const phrases = getCurrentPhrases();
    const completed = phrases.filter(Boolean).length;
    const config = getGridConfig(state.selectedCount);
    const missing = state.selectedCount - completed;

    elements.promptSpec.textContent =
      state.selectedCount + " 張・" + formatGridLabel(config);
    elements.promptCount.textContent = missing
      ? "已填 " + completed + " / " + state.selectedCount + " 句，還差 " + missing + " 句"
      : "已填 " + completed + " / " + state.selectedCount + " 句";
    elements.copyPromptButton.disabled = missing > 0;

    if (missing > 0) {
      elements.promptStatus.textContent = "請先補完每一格的貼圖文字，再複製 AI 提示詞。";
      elements.promptStatus.classList.add("is-error");
      elements.promptStatus.hidden = false;
    } else if (elements.promptStatus.classList.contains("is-error")) {
      elements.promptStatus.hidden = true;
      elements.promptStatus.classList.remove("is-error");
    }
  }

  // Prompt 的固定文案集中在这里；尺寸、网格、张数与用户填写的文字会在执行时自动插入。
  // 若要调整 AI 的角色、版面、视觉风格或禁止项目，直接编辑下方 return 数组中的对应文字即可。
  function buildAIPrompt() {
    const config = getGridConfig(state.selectedCount);
    const sourceSpec = getSourceImageSpec(state.selectedCount);
    const phrases = getCurrentPhrases();
    const ratio = formatSimplifiedRatio(config.columns, config.rows);
    // 每句用「」包住，讓 AI 分得清哪些是要照抄的貼圖文字、哪些是規則。
    const phraseBlock = phrases.map(function (phrase) {
      return "「" + phrase + "」";
    }).join("\n");

    // 背景先要真透明、做不到就退回純白：兩種裁切器都能處理。
    // 「不要棋盤格」必須明說：生圖 AI 常把灰白棋盤格畫進圖裡冒充透明。
    return [
      "請以我附上的 Q 版角色圖作為唯一角色來源，畫一張 LINE 貼圖排列大圖。這張圖之後會用程式自動切成 " + state.selectedCount + " 張，所以版面和背景請嚴格照做。",
      "",
      "【版面】",
      "- 只輸出一張完整圖片，不要分成多張。",
      "- 圖片比例 " + ratio + "，排成 " + config.columns + " 欄 × " + config.rows + " 行，共 " + state.selectedCount + " 格。用你能輸出的最高解析度（理想是 " + sourceSpec.imageWidth + " × " + sourceSpec.imageHeight + " px，每格 " + sourceSpec.cellSize + " × " + sourceSpec.cellSize + " px）。",
      "- 每一格大小完全相同、等距排列，不要讓某一行或某一欄特別高或特別寬。",
      "- 每格只放一位角色和一句文字，置中擺放。角色一定要全身入鏡，從頭到腳（包含雙腳）都要畫出來；空間不夠時，把角色和文字一起縮小，不可裁掉身體。",
      "- 任何角色、文字或道具都不可超出自己的格子，和相鄰格子之間要留明顯空白。",
      "",
      "【背景】",
      "- 請輸出真正透明背景的 PNG；如果無法輸出透明背景，整張圖的背景（包括格子和格子之間）就全部用同一個平塗純白色（#FFFFFF）。",
      "- 不要把灰白棋盤格畫進圖裡（那不是透明）；也不要漸層、陰影、地面投影、光暈、紙張紋理或任何背景圖案。",
      "- 角色、文字和道具外圍都要有完整封閉的粗黑外框；白色衣服、眼白和白色道具都要被黑框包住，不可直接碰到白色背景。",
      "",
      "【角色一致性】",
      "- 所有格子使用完全相同的角色，不可重新設計人物。",
      "- 髮型、臉型、五官、眼鏡、帽子、服裝、配件、身體比例、畫風與配色保持一致。",
      "- 每格只改變符合文字情境的表情、姿勢與肢體動作。",
      "- 大頭、小身體的日系可愛 Chibi Q 版比例，粗黑外框，色彩鮮豔明亮。",
      "",
      "【文字】",
      "以下每一行是一格的文字，由左至右、由上至下依序放入。只畫「」裡面的內容，「」本身不要畫：",
      phraseBlock,
      "- 每一格的文字逐字照抄，不要翻譯、改字、加字或漏字；中文一律用繁體字。",
      "- 文字裡的表情符號（例如 👋）請畫成文字旁的小圖案。",
      "- 字體大、粗、清楚；文字用鮮豔或深色填色並加粗黑外框，不要用白色字；文字放在角色上方或下方，不可蓋住角色。",
      "- 可依文字意思加入少量小道具，例如咖啡、筆電、愛心或星星，但不可喧賓奪主。",
      "",
      "【嚴格禁止】",
      "- 不要出現任何數字、序號、編號或格子標記。",
      "- 不要加入 Logo、浮水印、格子邊框、格線、分隔線或任何與貼圖無關的裝飾。",
      "- 不要新增其他角色，不要改變參考角色。",
      "",
      "輸出前請檢查：共 " + state.selectedCount + " 格、每格文字正確、背景是透明或純白且沒有棋盤格，再輸出這一張圖。"
    ].join("\n");
  }

  function formatSimplifiedRatio(columns, rows) {
    const divisor = greatestCommonDivisor(columns, rows);
    return (columns / divisor) + ":" + (rows / divisor);
  }

  function greatestCommonDivisor(first, second) {
    let a = first;
    let b = second;
    while (b !== 0) {
      const remainder = a % b;
      a = b;
      b = remainder;
    }
    return a;
  }

  async function copyAIPrompt() {
    const phrases = getCurrentPhrases();
    if (phrases.some(function (phrase) { return !phrase; })) {
      updatePromptUI();
      return;
    }

    const prompt = buildAIPrompt();
    elements.generatedPrompt.value = prompt;

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(prompt);
      } else {
        copyTextWithFallback(prompt);
      }
      elements.promptStatus.textContent = "✓ 已複製。貼給 ChatGPT 等生圖 AI 時，記得一起附上 Q 版角色圖。";
      elements.promptStatus.classList.remove("is-error");
      elements.promptStatus.hidden = false;
    } catch (error) {
      console.error(error);
      elements.promptStatus.textContent = "複製失敗，請重新點擊按鈕再試。";
      elements.promptStatus.classList.add("is-error");
      elements.promptStatus.hidden = false;
    }
  }

  function copyTextWithFallback(text) {
    const temporaryTextarea = document.createElement("textarea");
    temporaryTextarea.value = text;
    temporaryTextarea.setAttribute("readonly", "");
    temporaryTextarea.style.position = "fixed";
    temporaryTextarea.style.top = "-9999px";
    temporaryTextarea.style.left = "-9999px";
    temporaryTextarea.style.opacity = "0";
    document.body.append(temporaryTextarea);
    temporaryTextarea.focus();
    temporaryTextarea.select();
    temporaryTextarea.setSelectionRange(0, text.length);
    const copied = document.execCommand("copy");
    temporaryTextarea.remove();
    if (!copied) {
      throw new Error("Clipboard copy was rejected.");
    }
  }

  function getGridConfig(count) {
    return STICKER_CONFIGS[count] || STICKER_CONFIGS[DEFAULT_STICKER_COUNT];
  }

  function getSourceImageSpec(count) {
    const config = getGridConfig(count);
    const resolution = SOURCE_RESOLUTION_OPTIONS[state.sourceResolution];
    return {
      imageWidth: config.imageWidth * resolution.scale,
      imageHeight: config.imageHeight * resolution.scale,
      cellSize: config.cellSize * resolution.scale
    };
  }

  function getExportPreset() {
    return EXPORT_PRESETS[state.exportResolution];
  }

  function setSourceResolution(resolution) {
    if (!SOURCE_RESOLUTION_OPTIONS[resolution]) {
      return;
    }
    state.sourceResolution = resolution;
    elements.sourceResolutionInputs.forEach(function (input) {
      const isSelected = input.value === resolution;
      input.checked = isSelected;
      input.closest(".resolution-option").classList.toggle("is-selected", isSelected);
    });
    const sourceSpec = getSourceImageSpec(state.selectedCount);
    elements.recommendedImageSize.textContent = sourceSpec.imageWidth + " × " + sourceSpec.imageHeight + " px";
    elements.recommendedCellSize.textContent = sourceSpec.cellSize + " × " + sourceSpec.cellSize + " px";
    renderPhraseEditor();
    updateResolutionUI();
    updateBackgroundNote();
  }

  function setExportResolution(resolution) {
    if (!EXPORT_PRESETS[resolution]) {
      return;
    }
    state.exportResolution = resolution;
    elements.exportResolutionInputs.forEach(function (input) {
      const isSelected = input.value === resolution;
      input.checked = isSelected;
      input.closest(".resolution-option").classList.toggle("is-selected", isSelected);
    });
    if (state.stickers.length > 0) {
      clearStickers();
      elements.resultsSection.hidden = true;
    }
    updateResolutionUI();
    updateCropButton();
    updateDownloadAllButton();
  }

  function updateResolutionUI() {
    const sourceResolution = SOURCE_RESOLUTION_OPTIONS[state.sourceResolution];
    const sourceSpec = getSourceImageSpec(state.selectedCount);
    const exportPreset = getExportPreset();
    elements.sourceResolutionStatus.textContent = sourceResolution.label + "來源";
    elements.sourceResolutionNote.textContent = "建議以 " + sourceResolution.description + " 生成大圖（" + sourceSpec.imageWidth + " × " + sourceSpec.imageHeight + " px）。只更新 AI 提示詞，不會放大已上傳圖片。";
    elements.exportResolutionNote.textContent = exportPreset.lineCompliant
      ? "LINE：最多 370 × 320 px、1 MB，四周自動留 10 px、寬高調成偶數。"
      : exportPreset.label + "：非 LINE 上架檔；放大不會補回來源細節。";
  }

  async function handleFileUpload(file) {
    clearError();
    clearStickers();
    setSourceWorkspaceState(false);
    elements.resultsSection.hidden = true;
    elements.imageSummary.hidden = true;
    elements.cropPreviewSection.hidden = true;
    updateProgress(0, 0, "讀取圖片中…");

    if (!isSupportedFile(file)) {
      resetSourceState();
      showError("圖片格式無法處理，請使用 PNG、JPG、JPEG 或 WEBP。", elements.fileStatus);
      updateCropButton();
      return;
    }

    revokeSourceObjectUrl();
    state.sourceFile = file;
    state.sourceObjectUrl = URL.createObjectURL(file);

    try {
      const image = await loadImage(state.sourceObjectUrl);
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth || image.width;
      canvas.height = image.naturalHeight || image.height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0);

      state.sourceImage = image;
      state.sourceCanvas = canvas;
      state.sourceAnalysis = analyzeSourceCanvas(canvas);
      state.sourceHasTransparency = state.sourceAnalysis.hasTransparency;
      initializeGridLines();
      const alignedCount = autoAlignGridLines();
      state.removeLightBackground = !state.sourceHasTransparency;
      elements.removeLightBackground.checked = state.removeLightBackground;
      elements.removeLightBackground.disabled = state.sourceHasTransparency;
      updateCleanupControls();

      elements.fileStatus.textContent = file.name + " 已準備好，可以開始裁切。";
      elements.sourceThumbnail.src = state.sourceObjectUrl;
      elements.sourceFileName.textContent = file.name;
      elements.sourceDimensions.textContent = formatDimensions(canvas.width, canvas.height);
      elements.sourceFileSize.textContent = formatBytes(file.size);
      elements.sourceTransparency.textContent = state.sourceHasTransparency ? "有 alpha" : "沒有";
      const activeConfig = getGridConfig(state.selectedCount);
      elements.sourceGrid.textContent = formatGridLabel(activeConfig);
      updateBackgroundNote();
      elements.imageSummary.hidden = false;
      renderCropPreview();
      if (alignedCount) {
        elements.gridOffsetLabel.textContent = "已自動對齊 " + alignedCount + " 條可見分隔線；仍可拖曳微調。";
      }
      setSourceWorkspaceState(true);

      updateRatioWarning();
      updateCropButton();
      focusConfigurationAfterUpload();
    } catch (error) {
      console.error(error);
      resetSourceState();
      showError("圖片解析失敗，請確認圖片是有效的 PNG、JPG、JPEG 或 WEBP。", elements.fileStatus);
      updateCropButton();
    }
  }

  function isSupportedFile(file) {
    const supportedTypes = ["image/png", "image/jpeg", "image/webp"];
    const extension = file.name.toLowerCase().split(".").pop();
    return supportedTypes.includes(file.type) || ["png", "jpg", "jpeg", "webp"].includes(extension);
  }

  function loadImage(source) {
    return new Promise(function (resolve, reject) {
      const image = new Image();
      image.onload = function () {
        resolve(image);
      };
      image.onerror = reject;
      image.src = source;
    });
  }

  function analyzeSourceCanvas(canvas) {
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const separatorCountsX = new Uint32Array(canvas.width);
    const separatorCountsY = new Uint32Array(canvas.height);
    const inkCountsX = new Uint32Array(canvas.width);
    const inkCountsY = new Uint32Array(canvas.height);
    let hasTransparency = false;

    for (let y = 0; y < canvas.height; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        const pixelIndex = (y * canvas.width + x) * 4;
        const red = pixels[pixelIndex];
        const green = pixels[pixelIndex + 1];
        const blue = pixels[pixelIndex + 2];
        const alpha = pixels[pixelIndex + 3];
        if (alpha < 255) {
          hasTransparency = true;
        }
        const maximum = Math.max(red, green, blue);
        const minimum = Math.min(red, green, blue);
        const brightness = (red + green + blue) / 3;
        if (alpha > ALPHA_THRESHOLD && maximum - minimum <= 14 && brightness >= 165 && brightness < 250) {
          separatorCountsX[x] += 1;
          separatorCountsY[y] += 1;
        } else if (alpha > ALPHA_THRESHOLD && brightness < INK_BRIGHTNESS_MAX) {
          inkCountsX[x] += 1;
          inkCountsY[y] += 1;
        }
      }
    }

    return {
      width: canvas.width,
      height: canvas.height,
      hasTransparency: hasTransparency,
      separatorScoresX: Float32Array.from(separatorCountsX, function (count) {
        return count / canvas.height;
      }),
      separatorScoresY: Float32Array.from(separatorCountsY, function (count) {
        return count / canvas.width;
      }),
      inkScoresX: Float32Array.from(inkCountsX, function (count) {
        return count / canvas.height;
      }),
      inkScoresY: Float32Array.from(inkCountsY, function (count) {
        return count / canvas.width;
      })
    };
  }

  function updateRatioWarning() {
    if (!state.sourceCanvas) {
      elements.ratioWarning.hidden = true;
      return;
    }

    const validation = validateImageRatio(
      state.sourceCanvas.width,
      state.sourceCanvas.height,
      state.selectedCount
    );

    if (validation.isValid) {
      elements.ratioWarning.hidden = true;
      return;
    }

    elements.ratioWarning.textContent =
      "ℹ️ 目前選擇 " +
      formatGridLabel(validation.config) +
      "（圖片比例 " +
      formatSimplifiedRatio(validation.config.columns, validation.config.rows) +
      "），來源約為 " +
      formatRatio(validation.actualRatio) +
      "。比例不符不會阻止裁切；請先確認圖片內的欄列，再拖曳格線微調。";
    elements.ratioWarning.hidden = false;
  }

  function validateImageRatio(width, height, count) {
    const config = getGridConfig(count);
    const expectedRatio = config.columns / config.rows;
    const actualRatio = width / height;
    const relativeDifference = Math.abs(actualRatio - expectedRatio) / expectedRatio;

    return {
      isValid: relativeDifference <= RATIO_TOLERANCE,
      actualRatio: actualRatio,
      expectedRatio: expectedRatio,
      config: config
    };
  }

  function formatRatio(value) {
    if (value >= 1) {
      return value.toFixed(2) + ":1";
    }
    return "1:" + (1 / value).toFixed(2);
  }

  function isLowResolution(canvas, count) {
    const config = getGridConfig(count);
    return (
      canvas.width / config.columns < LOW_RESOLUTION_CELL_SIZE ||
      canvas.height / config.rows < LOW_RESOLUTION_CELL_SIZE
    );
  }

  function updateBackgroundNote() {
    if (!state.sourceCanvas) {
      return;
    }

    const notes = [];
    if (state.sourceHasTransparency) {
      notes.push("已保留透明背景。");
    } else if (state.removeLightBackground) {
      notes.push(state.backgroundCleanupMode === "strong" ? "強力近白清理已開啟。" : "智能近白清理已開啟。");
    } else {
      notes.push("白色背景會保留。");
    }
    if (state.autoSeamCleanup) {
      notes.push("會自動避開偵測到的灰色分隔線。");
    }
    if (isLowResolution(state.sourceCanvas, state.selectedCount)) {
      notes.push("⚠️ 來源解析度偏低。");
    }
    const sourceSpec = getSourceImageSpec(state.selectedCount);
    const config = getGridConfig(state.selectedCount);
    const actualCellSize = Math.min(
      state.sourceCanvas.width / config.columns,
      state.sourceCanvas.height / config.rows
    );
    if (actualCellSize < sourceSpec.cellSize) {
      notes.push("每格約 " + Math.round(actualCellSize) + " px，放大不會補回細節。");
    }
    elements.backgroundNote.textContent = notes.join(" ");
  }

  function updateCleanupControls() {
    const backgroundControlsDisabled = state.sourceHasTransparency || !state.removeLightBackground;
    elements.backgroundCleanupModeInputs.forEach(function (input) {
      input.disabled = backgroundControlsDisabled;
    });
    elements.cleanupModeNote.textContent = state.sourceHasTransparency
      ? "透明來源會直接保留 alpha，不需要近白去背。"
      : state.backgroundCleanupMode === "strong"
        ? "強力模式也會清除封閉白區；請預覽確認眼白與白色道具。"
        : "推薦智能模式；若文字內仍有白塊，再改用強力模式重新裁切。";
  }

  function clearResultsAfterProcessingChange() {
    if (!state.stickers.length) {
      return;
    }
    clearStickers();
    elements.resultsSection.hidden = true;
    updateCropButton();
    updateDownloadAllButton();
  }

  function updateCropButton() {
    const hasSource = Boolean(state.sourceCanvas);
    let buttonLabel = "先上傳圖片";
    let barLabel = "下一步";
    let barTitle = "先上傳圖片";

    if (state.isProcessing) {
      buttonLabel = "正在裁切…";
      barLabel = "處理中";
      barTitle = "正在產生貼圖";
    } else if (hasSource && state.stickers.length > 0) {
      buttonLabel = "重新裁切 " + state.selectedCount + " 張";
      barLabel = "已完成";
      barTitle = "需要調整時可重新裁切";
    } else if (hasSource) {
      buttonLabel = "確認網格並裁切 " + state.selectedCount + " 張";
      barLabel = "下一步";
      barTitle = "確認網格後開始裁切";
    }

    elements.cropButton.disabled = !hasSource || state.isProcessing;
    elements.cropButtonLabel.textContent = buttonLabel;
    elements.exportBarLabel.textContent = barLabel;
    elements.exportBarTitle.textContent = barTitle;
  }

  function focusConfigurationAfterUpload() {
    if (!window.matchMedia("(max-width: 719px)").matches || !elements.configPanel) {
      return;
    }

    window.requestAnimationFrame(function () {
      const rect = elements.configPanel.getBoundingClientRect();
      if (rect.top > window.innerHeight * 0.72) {
        elements.configPanel.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  function formatGridLabel(config) {
    return config.columns + " 欄 × " + config.rows + " 行";
  }

  function initializeGridLines() {
    state.activeGridLineLabel = "";
    if (!state.sourceCanvas) {
      state.gridLinesX = null;
      state.gridLinesY = null;
      return;
    }

    const config = getGridConfig(state.selectedCount);
    state.gridLinesX = Array.from({ length: config.columns + 1 }, function (_, index) {
      return (state.sourceCanvas.width / config.columns) * index;
    });
    state.gridLinesY = Array.from({ length: config.rows + 1 }, function (_, index) {
      return (state.sourceCanvas.height / config.rows) * index;
    });
  }

  function autoAlignGridLines() {
    if (!state.sourceCanvas || !state.sourceAnalysis || !state.gridLinesX || !state.gridLinesY) {
      return 0;
    }

    let alignedCount = 0;
    const axes = [
      { name: "x", lines: state.gridLinesX, length: state.sourceCanvas.width },
      { name: "y", lines: state.gridLinesY, length: state.sourceCanvas.height }
    ];

    axes.forEach(function (axis) {
      const averageCellSize = axis.length / (axis.lines.length - 1);
      const searchRadius = Math.max(8, Math.round(averageCellSize * SEAM_AUTO_ALIGN_RADIUS_RATIO));
      const alignedLines = axis.lines.slice();

      for (let index = 1; index < axis.lines.length - 1; index += 1) {
        const band = findSeparatorBand(
          state.sourceAnalysis,
          axis.name,
          axis.lines[index],
          searchRadius
        );
        if (!band || band.score < SEAM_SCORE_THRESHOLD) {
          continue;
        }

        const candidate = (band.start + band.end) / 2;
        const minimum = alignedLines[index - 1] + MIN_GRID_CELL_SIZE;
        const maximum = axis.lines[index + 1] - MIN_GRID_CELL_SIZE;
        if (candidate < minimum || candidate > maximum) {
          continue;
        }
        alignedLines[index] = candidate;
        alignedCount += 1;
      }

      if (axis.name === "x") {
        state.gridLinesX = alignedLines;
      } else {
        state.gridLinesY = alignedLines;
      }
    });

    return alignedCount;
  }

  function findSeparatorBand(sourceAnalysis, axis, position, searchRadius) {
    if (!sourceAnalysis) {
      return null;
    }

    const axisLength = axis === "x" ? sourceAnalysis.width : sourceAnalysis.height;
    const center = Math.round(position);
    const start = Math.max(1, center - searchRadius);
    const end = Math.min(axisLength - 2, center + searchRadius);
    let bestCoordinate = -1;
    let bestScore = 0;
    const scores = [];

    for (let coordinate = start; coordinate <= end; coordinate += 1) {
      const score = getSeparatorLineScore(sourceAnalysis, axis, coordinate);
      scores.push({ coordinate: coordinate, score: score });
      if (score > bestScore) {
        bestScore = score;
        bestCoordinate = coordinate;
      }
    }

    const sortedScores = scores.map(function (entry) { return entry.score; }).sort(function (a, b) { return a - b; });
    const baselineScore = sortedScores[Math.floor(sortedScores.length / 2)] || 0;
    if (
      bestCoordinate < 0 ||
      bestScore < SEAM_SCORE_THRESHOLD ||
      bestScore - baselineScore < SEAM_SCORE_PROMINENCE
    ) {
      return null;
    }

    const continuationScore = Math.max(0.16, bestScore * 0.4);
    let bandStart = bestCoordinate;
    let bandEnd = bestCoordinate;
    function scoreAt(coordinate) {
      return scores[coordinate - start] ? scores[coordinate - start].score : 0;
    }
    while (bandStart > start && scoreAt(bandStart - 1) >= continuationScore) {
      bandStart -= 1;
    }
    while (bandEnd < end && scoreAt(bandEnd + 1) >= continuationScore) {
      bandEnd += 1;
    }
    const maximumBandWidth = Math.max(8, Math.round(searchRadius * SEAM_MAX_BAND_RATIO));
    if (bandEnd - bandStart + 1 > maximumBandWidth) {
      return null;
    }
    if (getAdjacentInkScore(sourceAnalysis, axis, bandStart, bandEnd) >= bestScore * SEAM_EDGE_INK_RATIO) {
      return null;
    }

    return { start: bandStart, end: bandEnd, score: bestScore, prominence: bestScore - baselineScore };
  }

  function getSeparatorLineScore(sourceAnalysis, axis, coordinate) {
    const scores = axis === "x" ? sourceAnalysis.separatorScoresX : sourceAnalysis.separatorScoresY;
    return scores[coordinate] || 0;
  }

  function getAdjacentInkScore(sourceAnalysis, axis, bandStart, bandEnd) {
    const scores = axis === "x" ? sourceAnalysis.inkScoresX : sourceAnalysis.inkScoresY;
    let maximum = 0;
    for (let offset = 1; offset <= SEAM_EDGE_INK_REACH; offset += 1) {
      maximum = Math.max(maximum, scores[bandStart - offset] || 0, scores[bandEnd + offset] || 0);
    }
    return maximum;
  }

  function renderCropPreview() {
    if (!state.sourceCanvas) {
      elements.cropPreviewSection.hidden = true;
      elements.gridOffsetLabel.textContent = "確認圖片內的網格，再拖曳格線微調。";
      return;
    }

    const config = getGridConfig(state.selectedCount);
    if (!state.gridLinesX || !state.gridLinesY) {
      initializeGridLines();
    }
    const linesX = state.gridLinesX;
    const linesY = state.gridLinesY;
    const canvas = elements.cropPreviewCanvas;
    const context = canvas.getContext("2d");
    canvas.width = state.sourceCanvas.width;
    canvas.height = state.sourceCanvas.height;
    canvas.parentElement.style.setProperty("--preview-ratio", String(canvas.width / canvas.height));
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(state.sourceCanvas, 0, 0);

    const shortestSide = Math.min(canvas.width, canvas.height);
    const innerLineWidth = Math.max(4, Math.round(shortestSide / 230));
    const innerLineHaloWidth = innerLineWidth + Math.max(5, Math.round(shortestSide / 300));
    const outerBandWidth = Math.max(14, Math.round(shortestSide / 60));
    const outerLineWidth = Math.max(7, Math.round(shortestSide / 145));
    const outerLineHaloWidth = outerLineWidth + Math.max(6, Math.round(shortestSide / 220));
    const handleRadius = Math.max(10, Math.round(shortestSide / 52));
    const handleOffset = handleRadius + 5;

    context.save();
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "rgba(255, 253, 249, 0.9)";
    context.lineWidth = innerLineHaloWidth;
    context.setLineDash([18, 12]);
    for (let column = 1; column < config.columns; column += 1) {
      const x = Math.round(linesX[column]);
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, canvas.height);
      context.stroke();
    }
    for (let row = 1; row < config.rows; row += 1) {
      const y = Math.round(linesY[row]);
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(canvas.width, y);
      context.stroke();
    }
    context.strokeStyle = "rgba(12, 86, 90, 1)";
    context.lineWidth = innerLineWidth;
    context.setLineDash([18, 12]);
    for (let column = 1; column < config.columns; column += 1) {
      const x = Math.round(linesX[column]);
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, canvas.height);
      context.stroke();
    }
    for (let row = 1; row < config.rows; row += 1) {
      const y = Math.round(linesY[row]);
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(canvas.width, y);
      context.stroke();
    }
    context.restore();

    context.save();
    context.strokeStyle = "rgba(201, 87, 91, 0.24)";
    context.lineWidth = outerBandWidth;
    context.setLineDash([]);
    context.strokeRect(outerBandWidth / 2, outerBandWidth / 2, canvas.width - outerBandWidth, canvas.height - outerBandWidth);
    context.strokeStyle = "rgba(255, 253, 249, 0.96)";
    context.lineWidth = outerLineHaloWidth;
    context.strokeRect(outerLineHaloWidth / 2, outerLineHaloWidth / 2, canvas.width - outerLineHaloWidth, canvas.height - outerLineHaloWidth);
    context.strokeStyle = "rgba(184, 65, 70, 1)";
    context.lineWidth = outerLineWidth;
    context.setLineDash([]);
    context.strokeRect(outerLineWidth / 2, outerLineWidth / 2, canvas.width - outerLineWidth, canvas.height - outerLineWidth);
    for (let column = 1; column < config.columns; column += 1) {
      drawGridHandle(context, linesX[column], handleOffset, handleRadius);
    }
    for (let row = 1; row < config.rows; row += 1) {
      drawGridHandle(context, handleOffset, linesY[row], handleRadius);
    }
    context.restore();

    elements.previewGridBadge.textContent = formatGridLabel(config);
    elements.gridOffsetLabel.textContent = state.activeGridLineLabel ||
      "確認圖片內的網格，再拖曳格線微調・最小格寬／高 " + MIN_GRID_CELL_SIZE + " px";
    elements.cropPreviewSection.hidden = false;
  }

  function drawGridHandle(context, x, y, radius) {
    context.fillStyle = "rgba(255, 253, 249, 0.96)";
    context.beginPath();
    context.arc(x, y, radius + 5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "rgba(255, 184, 102, 1)";
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "rgba(184, 65, 70, 1)";
    context.lineWidth = Math.max(2, Math.round(radius / 4));
    context.stroke();
  }

  function resetGridPosition() {
    initializeGridLines();
    clearResultsAfterProcessingChange();
    state.activeGridLineLabel = "已重設為標準等分網格";
    renderCropPreview();
    window.setTimeout(function () {
      if (state.activeGridLineLabel === "已重設為標準等分網格") {
        state.activeGridLineLabel = "";
        renderCropPreview();
      }
    }, 1600);
  }

  function handleGridPointerDown(event) {
    if (!state.sourceCanvas || state.isProcessing) {
      return;
    }

    const point = getGridPointerPosition(event);
    const target = findClosestGridLine(point);
    if (!target) {
      state.activeGridLineLabel = "請拖曳青色虛線或橘色拖曳點調整格線";
      renderCropPreview();
      return;
    }

    elements.cropPreviewCanvas.setPointerCapture(event.pointerId);
    elements.cropPreviewCanvas.dataset.dragging = "true";
    elements.cropPreviewCanvas._gridDrag = {
      pointerId: event.pointerId,
      mode: target.axis,
      index: target.index,
      candidates: target.candidates,
      startX: point.x,
      startY: point.y,
      linesX: state.gridLinesX.slice(),
      linesY: state.gridLinesY.slice()
    };

    state.activeGridLineLabel = target.axis !== "auto"
      ? getGridLineLabel(target)
      : "請沿要調整的方向拖曳格線";
    renderCropPreview();
  }

  function handleGridPointerMove(event) {
    const drag = elements.cropPreviewCanvas._gridDrag;
    if (!drag || drag.pointerId !== event.pointerId || !state.sourceCanvas) {
      return;
    }

    const point = getGridPointerPosition(event);
    const deltaX = point.x - drag.startX;
    const deltaY = point.y - drag.startY;

    if (drag.mode === "auto") {
      if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 2) {
        return;
      }
      drag.mode = Math.abs(deltaX) >= Math.abs(deltaY) ? "x" : "y";
      drag.index = drag.candidates[drag.mode].index;
      state.activeGridLineLabel = getGridLineLabel({ axis: drag.mode, index: drag.index });
    }

    if (drag.mode === "x") {
      state.gridLinesX = drag.linesX.slice();
      state.gridLinesX[drag.index] = clampGridLine(
        drag.linesX[drag.index] + deltaX,
        drag.index === 0 ? 0 : drag.linesX[drag.index - 1] + MIN_GRID_CELL_SIZE,
        drag.index === drag.linesX.length - 1
          ? state.sourceCanvas.width
          : drag.linesX[drag.index + 1] - MIN_GRID_CELL_SIZE
      );
    } else if (drag.mode === "y") {
      state.gridLinesY = drag.linesY.slice();
      state.gridLinesY[drag.index] = clampGridLine(
        drag.linesY[drag.index] + deltaY,
        drag.index === 0 ? 0 : drag.linesY[drag.index - 1] + MIN_GRID_CELL_SIZE,
        drag.index === drag.linesY.length - 1
          ? state.sourceCanvas.height
          : drag.linesY[drag.index + 1] - MIN_GRID_CELL_SIZE
      );
    }
    renderCropPreview();
  }

  function handleGridPointerUp(event) {
    const drag = elements.cropPreviewCanvas._gridDrag;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    elements.cropPreviewCanvas.releasePointerCapture(event.pointerId);
    elements.cropPreviewCanvas.removeAttribute("data-dragging");
    elements.cropPreviewCanvas._gridDrag = null;
    clearResultsAfterProcessingChange();
    state.activeGridLineLabel = "";
    renderCropPreview();
  }

  function getGridPointerPosition(event) {
    const rect = elements.cropPreviewCanvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (state.sourceCanvas.width / rect.width),
      y: (event.clientY - rect.top) * (state.sourceCanvas.height / rect.height)
    };
  }

  function findClosestGridLine(point) {
    const rect = elements.cropPreviewCanvas.getBoundingClientRect();
    const thresholdX = GRID_LINE_HIT_DISTANCE * (state.sourceCanvas.width / rect.width);
    const thresholdY = GRID_LINE_HIT_DISTANCE * (state.sourceCanvas.height / rect.height);
    let closestX = null;
    let closestY = null;

    state.gridLinesX.forEach(function (line, index) {
      const distance = Math.abs(point.x - line);
      if (distance <= thresholdX && (!closestX || distance < closestX.distance)) {
        closestX = { axis: "x", index: index, distance: distance };
      }
    });
    state.gridLinesY.forEach(function (line, index) {
      const distance = Math.abs(point.y - line);
      if (distance <= thresholdY && (!closestY || distance < closestY.distance)) {
        closestY = { axis: "y", index: index, distance: distance };
      }
    });

    if (closestX && closestY) {
      const tieDistance = Math.min(thresholdX, thresholdY) * 0.35;
      if (Math.abs(closestX.distance - closestY.distance) <= tieDistance) {
        return {
          axis: "auto",
          candidates: { x: closestX, y: closestY }
        };
      }
    }
    if (!closestX) {
      return closestY;
    }
    if (!closestY) {
      return closestX;
    }
    return closestX.distance <= closestY.distance ? closestX : closestY;
  }

  function getGridLineLabel(target) {
    const lines = target.axis === "x" ? state.gridLinesX : state.gridLinesY;
    const direction = target.axis === "x" ? "垂直" : "水平";
    if (target.index === 0 || target.index === lines.length - 1) {
      return "正在調整圖片 " + direction + "外框";
    }
    return "正在調整第 " + target.index + " 條" + direction + "格線";
  }

  function clampGridLine(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }


  async function cropStickers() {
    if (!state.sourceCanvas || state.isProcessing) {
      return;
    }

    state.isProcessing = true;
    clearError();
    clearStickers();
    elements.resultsSection.hidden = true;
    elements.progressPanel.hidden = false;
    updateCropButton();
    updateDownloadAllButton();

    const config = getGridConfig(state.selectedCount);
    const total = config.columns * config.rows;
    const lowResolution = isLowResolution(state.sourceCanvas, state.selectedCount);

    updateProgress(0, total, lowResolution ? "圖片解析度可能不足，正在處理…" : "準備裁切…");

    try {
      for (let index = 0; index < total; index += 1) {
        const row = Math.floor(index / config.columns);
        const column = index % config.columns;
        const cropCanvas = cropCell(state.sourceCanvas, column, row, config);
        const outputHasAlpha = state.sourceHasTransparency || state.removeLightBackground;
        const backgroundProcessedCanvas = state.removeLightBackground && !state.sourceHasTransparency
          ? removeNearWhiteBackground(cropCanvas)
          : cropCanvas;
        const cleanedCanvas = outputHasAlpha
          ? removeEdgeFragments(backgroundProcessedCanvas)
          : backgroundProcessedCanvas;
        const trimmedCanvas = outputHasAlpha
          ? trimTransparentArea(cleanedCanvas, TRIM_SAFETY_MARGIN)
          : cleanedCanvas;
        const quality = analyzeStickerQuality(trimmedCanvas);
        const resizedCanvas = outputHasAlpha
          ? fitStickerCanvas(trimmedCanvas)
          : resizeSticker(trimmedCanvas);
        const blob = await canvasToBlob(resizedCanvas, "image/png");

        const validation = validateSticker(blob, resizedCanvas.width, resizedCanvas.height);
        state.stickers.push({
          index: index,
          filename: getStickerFilename(index),
          blob: blob,
          url: URL.createObjectURL(blob),
          width: resizedCanvas.width,
          height: resizedCanvas.height,
          size: blob.size,
          valid: validation.valid,
          validation: validation,
          quality: quality
        });

        updateProgress(index + 1, total, "正在裁切貼圖…");
        await nextFrame();
      }

      renderResults();
      elements.progressPanel.hidden = true;
      elements.resultsSection.hidden = false;
      elements.resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      console.error(error);
      clearStickers();
      elements.progressPanel.hidden = true;
      showError("裁切失敗，請確認圖片是規則排列的貼圖網格。", elements.errorMessage);
    } finally {
      state.isProcessing = false;
      updateCropButton();
      updateDownloadAllButton();
    }
  }

  function cropCell(sourceCanvas, column, row, config) {
    const bounds = getCellCropBounds(sourceCanvas, column, row, config);
    const left = bounds.left;
    const top = bounds.top;
    const right = bounds.right;
    const bottom = bounds.bottom;
    const width = Math.max(1, right - left);
    const height = Math.max(1, bottom - top);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.clearRect(0, 0, width, height);
    if (!state.sourceHasTransparency && !state.removeLightBackground) {
      context.fillStyle = getOpaqueEdgeFillColor(sourceCanvas);
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(sourceCanvas, left, top, width, height, 0, 0, width, height);
    return canvas;
  }

  function getCellCropBounds(sourceCanvas, column, row) {
    const fallback = {
      left: Math.round(state.gridLinesX[column] + CELL_SAFE_MARGIN),
      top: Math.round(state.gridLinesY[row] + CELL_SAFE_MARGIN),
      right: Math.round(state.gridLinesX[column + 1] - CELL_SAFE_MARGIN),
      bottom: Math.round(state.gridLinesY[row + 1] - CELL_SAFE_MARGIN)
    };

    if (!state.autoSeamCleanup || !state.sourceAnalysis) {
      return fallback;
    }

    const adaptive = {
      left: resolveAdaptiveCropEdge("x", state.gridLinesX[column], "start", sourceCanvas.width, fallback.left),
      top: resolveAdaptiveCropEdge("y", state.gridLinesY[row], "start", sourceCanvas.height, fallback.top),
      right: resolveAdaptiveCropEdge("x", state.gridLinesX[column + 1], "end", sourceCanvas.width, fallback.right),
      bottom: resolveAdaptiveCropEdge("y", state.gridLinesY[row + 1], "end", sourceCanvas.height, fallback.bottom)
    };

    if (adaptive.right - adaptive.left < MIN_GRID_CELL_SIZE || adaptive.bottom - adaptive.top < MIN_GRID_CELL_SIZE) {
      return fallback;
    }
    return adaptive;
  }

  function resolveAdaptiveCropEdge(axis, position, side, axisLength, fallback) {
    if (position <= 1 || position >= axisLength - 1) {
      return fallback;
    }
    const band = findSeparatorBand(state.sourceAnalysis, axis, position, SEAM_LOCAL_SEARCH_RADIUS);
    if (!band) {
      return fallback;
    }
    return side === "start"
      ? Math.min(axisLength - 1, Math.ceil(band.end + 1 + SEAM_EXTRA_PADDING))
      : Math.max(1, Math.floor(band.start - SEAM_EXTRA_PADDING));
  }

  function getOpaqueEdgeFillColor(canvas) {
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const points = [
      [0, 0],
      [canvas.width - 1, 0],
      [0, canvas.height - 1],
      [canvas.width - 1, canvas.height - 1]
    ];
    const totals = points.reduce(function (result, point) {
      const pixel = context.getImageData(point[0], point[1], 1, 1).data;
      result[0] += pixel[0];
      result[1] += pixel[1];
      result[2] += pixel[2];
      return result;
    }, [0, 0, 0]);
    return "rgb(" + totals.map(function (value) {
      return Math.round(value / points.length);
    }).join(", ") + ")";
  }

  function removeNearWhiteBackground(canvas) {
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;
    const pixelCount = canvas.width * canvas.height;
    const backgroundPalette = estimateBackgroundPalette(imageData);
    const candidateMask = new Uint8Array(pixelCount);

    for (let position = 0; position < pixelCount; position += 1) {
      const pixelIndex = position * 4;
      if (pixels[pixelIndex + 3] <= ALPHA_THRESHOLD) {
        continue;
      }
      const match = matchBackgroundColor(pixels, pixelIndex, backgroundPalette);
      const brightness = (pixels[pixelIndex] + pixels[pixelIndex + 1] + pixels[pixelIndex + 2]) / 3;
      if (match.distance <= BACKGROUND_CANDIDATE_DISTANCE && brightness >= 135) {
        candidateMask[position] = 1;
      }
    }

    if (state.backgroundCleanupMode === "strong") {
      for (let position = 0; position < pixelCount; position += 1) {
        if (candidateMask[position]) {
          applyBackgroundTransparency(pixels, position * 4, backgroundPalette);
        }
      }
    } else {
      removeEdgeConnectedBackground(
        pixels,
        candidateMask,
        canvas.width,
        canvas.height,
        backgroundPalette
      );
    }

    context.putImageData(imageData, 0, 0);
    return canvas;
  }

  function removeEdgeConnectedBackground(pixels, candidateMask, width, height, backgroundPalette) {
    const queue = [];
    const visited = new Uint8Array(width * height);

    function enqueue(position) {
      if (!candidateMask[position] || visited[position]) {
        return;
      }
      visited[position] = 1;
      queue.push(position);
    }

    for (let x = 0; x < width; x += 1) {
      enqueue(x);
      enqueue((height - 1) * width + x);
    }
    for (let y = 1; y < height - 1; y += 1) {
      enqueue(y * width);
      enqueue(y * width + width - 1);
    }

    let queueIndex = 0;
    while (queueIndex < queue.length) {
      const position = queue[queueIndex];
      queueIndex += 1;
      applyBackgroundTransparency(pixels, position * 4, backgroundPalette);
      const x = position % width;
      const y = Math.floor(position / width);

      for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
        for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
          if (offsetX === 0 && offsetY === 0) {
            continue;
          }
          const nextX = x + offsetX;
          const nextY = y + offsetY;
          if (nextX < 0 || nextY < 0 || nextX >= width || nextY >= height) {
            continue;
          }
          enqueue(nextY * width + nextX);
        }
      }
    }
  }

  // 回傳每格外緣的背景色：一般白底只有一種；AI 把灰白棋盤格畫進圖裡（假透明）時會有兩種。
  function estimateBackgroundPalette(imageData) {
    const samples = [];
    const pixels = imageData.data;

    function sample(x, y) {
      const pixelIndex = (y * imageData.width + x) * 4;
      const red = pixels[pixelIndex];
      const green = pixels[pixelIndex + 1];
      const blue = pixels[pixelIndex + 2];
      const alpha = pixels[pixelIndex + 3];
      const maximum = Math.max(red, green, blue);
      const minimum = Math.min(red, green, blue);
      const brightness = (red + green + blue) / 3;
      if (alpha > ALPHA_THRESHOLD && brightness >= 190 && maximum - minimum <= 50) {
        samples.push([red, green, blue, brightness]);
      }
    }

    for (let x = 0; x < imageData.width; x += 1) {
      sample(x, 0);
      sample(x, imageData.height - 1);
    }
    for (let y = 1; y < imageData.height - 1; y += 1) {
      sample(0, y);
      sample(imageData.width - 1, y);
    }

    if (samples.length < 8) {
      return [[255, 255, 255]];
    }
    samples.sort(function (first, second) { return second[3] - first[3]; });
    const primary = getMedianColor(samples.slice(0, Math.max(8, Math.ceil(samples.length * 0.6))));

    const otherTones = samples.filter(function (entry) {
      return getColorDistance(entry, 0, primary) > BACKGROUND_SECONDARY_MIN_DISTANCE &&
        Math.max(entry[0], entry[1], entry[2]) - Math.min(entry[0], entry[1], entry[2]) <= BACKGROUND_TONE_TOLERANCE;
    });
    if (otherTones.length < samples.length * BACKGROUND_SECONDARY_MIN_SHARE) {
      return [primary];
    }
    const secondary = getMedianColor(otherTones);
    const consistentTones = otherTones.filter(function (entry) {
      return getColorDistance(entry, 0, secondary) <= BACKGROUND_TONE_TOLERANCE;
    });
    return consistentTones.length >= otherTones.length * 0.7 ? [primary, secondary] : [primary];
  }

  function getMedianColor(entries) {
    return [0, 1, 2].map(function (channel) {
      const values = entries.map(function (entry) { return entry[channel]; }).sort(function (a, b) { return a - b; });
      return values[Math.floor(values.length / 2)];
    });
  }

  function getColorDistance(pixels, pixelIndex, color) {
    return Math.max(
      Math.abs(pixels[pixelIndex] - color[0]),
      Math.abs(pixels[pixelIndex + 1] - color[1]),
      Math.abs(pixels[pixelIndex + 2] - color[2])
    );
  }

  // 找最接近的背景色；介於兩種棋盤格色之間的中性色（格子交界的抗鋸齒）也算背景。
  function matchBackgroundColor(pixels, pixelIndex, backgroundPalette) {
    let bestColor = backgroundPalette[0];
    let bestDistance = getColorDistance(pixels, pixelIndex, bestColor);
    for (let index = 1; index < backgroundPalette.length; index += 1) {
      const distance = getColorDistance(pixels, pixelIndex, backgroundPalette[index]);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestColor = backgroundPalette[index];
      }
    }

    if (backgroundPalette.length > 1 && bestDistance > 0) {
      const red = pixels[pixelIndex];
      const green = pixels[pixelIndex + 1];
      const blue = pixels[pixelIndex + 2];
      const brightness = (red + green + blue) / 3;
      const toneBrightness = backgroundPalette.map(function (color) { return (color[0] + color[1] + color[2]) / 3; });
      const isNeutral = Math.max(red, green, blue) - Math.min(red, green, blue) <= BACKGROUND_TONE_TOLERANCE;
      if (
        isNeutral &&
        brightness >= Math.min.apply(null, toneBrightness) - BACKGROUND_TONE_TOLERANCE / 2 &&
        brightness <= Math.max.apply(null, toneBrightness) + BACKGROUND_TONE_TOLERANCE / 2
      ) {
        bestDistance = 0;
      }
    }
    return { color: bestColor, distance: bestDistance };
  }

  function applyBackgroundTransparency(pixels, pixelIndex, backgroundPalette) {
    const match = matchBackgroundColor(pixels, pixelIndex, backgroundPalette);
    const backgroundColor = match.color;
    const alphaScale = Math.max(0, Math.min(1, (match.distance - 3) / (BACKGROUND_FULL_ALPHA_DISTANCE - 3)));
    const originalAlpha = pixels[pixelIndex + 3] / 255;
    const newAlpha = originalAlpha * alphaScale;

    if (newAlpha * 255 <= ALPHA_THRESHOLD) {
      pixels[pixelIndex] = 0;
      pixels[pixelIndex + 1] = 0;
      pixels[pixelIndex + 2] = 0;
      pixels[pixelIndex + 3] = 0;
      return;
    }

    if (alphaScale < 0.98) {
      for (let channel = 0; channel < 3; channel += 1) {
        const foreground = (pixels[pixelIndex + channel] - backgroundColor[channel] * (1 - alphaScale)) / alphaScale;
        pixels[pixelIndex + channel] = Math.max(0, Math.min(255, Math.round(foreground)));
      }
    }
    pixels[pixelIndex + 3] = Math.round(newAlpha * 255);
  }

  function trimTransparentArea(canvas, safetyMargin) {
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;
    let minX = canvas.width;
    let minY = canvas.height;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < canvas.height; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        const alpha = pixels[(y * canvas.width + x) * 4 + 3];
        if (alpha > ALPHA_THRESHOLD) {
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
      }
    }

    if (maxX < 0 || maxY < 0) {
      return canvas;
    }

    const left = Math.max(0, minX - safetyMargin);
    const top = Math.max(0, minY - safetyMargin);
    const right = Math.min(canvas.width, maxX + safetyMargin + 1);
    const bottom = Math.min(canvas.height, maxY + safetyMargin + 1);
    const trimmedCanvas = document.createElement("canvas");
    trimmedCanvas.width = Math.max(1, right - left);
    trimmedCanvas.height = Math.max(1, bottom - top);
    const trimmedContext = trimmedCanvas.getContext("2d", { willReadFrequently: true });
    trimmedContext.clearRect(0, 0, trimmedCanvas.width, trimmedCanvas.height);
    trimmedContext.drawImage(
      canvas,
      left,
      top,
      trimmedCanvas.width,
      trimmedCanvas.height,
      0,
      0,
      trimmedCanvas.width,
      trimmedCanvas.height
    );
    return trimmedCanvas;
  }

  // 鄰格角色的鞋底、文字邊角常越過格線，裁切後在貼圖邊緣留下細條。
  // 只清除「碰到邊緣、沿邊緣扁長、面積很小」的獨立碎片，貼邊的主體與文字不受影響。
  function removeEdgeFragments(canvas) {
    const width = canvas.width;
    const height = canvas.height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const imageData = context.getImageData(0, 0, width, height);
    const pixels = imageData.data;
    const labels = new Int32Array(width * height);
    const components = [];
    let opaqueTotal = 0;

    for (let start = 0; start < width * height; start += 1) {
      if (labels[start] || pixels[start * 4 + 3] <= ALPHA_THRESHOLD) {
        continue;
      }
      const component = { id: components.length + 1, area: 0, minX: width, minY: height, maxX: -1, maxY: -1 };
      const queue = [start];
      labels[start] = component.id;
      for (let queueIndex = 0; queueIndex < queue.length; queueIndex += 1) {
        const position = queue[queueIndex];
        const x = position % width;
        const y = (position - x) / width;
        component.area += 1;
        component.minX = Math.min(component.minX, x);
        component.maxX = Math.max(component.maxX, x);
        component.minY = Math.min(component.minY, y);
        component.maxY = Math.max(component.maxY, y);
        for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
          for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
            const nextX = x + offsetX;
            const nextY = y + offsetY;
            if (nextX < 0 || nextY < 0 || nextX >= width || nextY >= height) {
              continue;
            }
            const next = nextY * width + nextX;
            if (!labels[next] && pixels[next * 4 + 3] > ALPHA_THRESHOLD) {
              labels[next] = component.id;
              queue.push(next);
            }
          }
        }
      }
      opaqueTotal += component.area;
      components.push(component);
    }

    const removable = new Uint8Array(components.length + 1);
    let removedAny = false;
    components.forEach(function (component) {
      if (component.area > opaqueTotal * EDGE_FRAGMENT_MAX_SHARE) {
        return;
      }
      const spanX = component.maxX - component.minX + 1;
      const spanY = component.maxY - component.minY + 1;
      const edges = [
        { touches: component.minY === 0, depth: component.maxY + 1, along: spanX, limit: height },
        { touches: component.maxY === height - 1, depth: height - component.minY, along: spanX, limit: height },
        { touches: component.minX === 0, depth: component.maxX + 1, along: spanY, limit: width },
        { touches: component.maxX === width - 1, depth: width - component.minX, along: spanY, limit: width }
      ];
      const isSliver = edges.some(function (edge) {
        return edge.touches &&
          edge.depth <= Math.max(EDGE_SPECK_MAX_DEPTH, edge.limit * EDGE_FRAGMENT_MAX_DEPTH_RATIO) &&
          (edge.along >= edge.depth * 2 || edge.depth <= EDGE_SPECK_MAX_DEPTH);
      });
      if (isSliver) {
        removable[component.id] = 1;
        removedAny = true;
      }
    });

    if (!removedAny) {
      return canvas;
    }
    for (let position = 0; position < width * height; position += 1) {
      if (removable[labels[position]]) {
        pixels.fill(0, position * 4, position * 4 + 4);
      }
    }
    context.putImageData(imageData, 0, 0);
    return canvas;
  }

  // LINE 要求內容與邊緣保留約 10 px、寬高為偶數：先依輸出規格縮放內容，再補透明邊。
  function fitStickerCanvas(canvas) {
    const exportPreset = getExportPreset();
    const content = trimTransparentArea(canvas, 0);
    const boundedScale = Math.min(
      (exportPreset.maxWidth - OUTPUT_MARGIN * 2) / content.width,
      (exportPreset.maxHeight - OUTPUT_MARGIN * 2) / content.height
    );
    const scale = exportPreset.lineCompliant
      ? Math.min(1, boundedScale)
      : Math.min(exportPreset.scale, boundedScale);
    const contentWidth = Math.max(1, Math.round(content.width * scale));
    const contentHeight = Math.max(1, Math.round(content.height * scale));
    const width = roundUpToEven(contentWidth + OUTPUT_MARGIN * 2);
    const height = roundUpToEven(contentHeight + OUTPUT_MARGIN * 2);

    const fittedCanvas = document.createElement("canvas");
    fittedCanvas.width = width;
    fittedCanvas.height = height;
    const context = fittedCanvas.getContext("2d", { willReadFrequently: true });
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.clearRect(0, 0, width, height);
    context.drawImage(
      content,
      Math.floor((width - contentWidth) / 2),
      Math.floor((height - contentHeight) / 2),
      contentWidth,
      contentHeight
    );
    return fittedCanvas;
  }

  function roundUpToEven(value) {
    return value % 2 === 0 ? value : value + 1;
  }

  function analyzeStickerQuality(canvas) {
    if (!state.sourceHasTransparency && !state.removeLightBackground) {
      return { valid: true, message: "白底已保留", whiteRatio: 0, edgeRatio: 0 };
    }

    const context = canvas.getContext("2d", { willReadFrequently: true });
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;
    const totalPixels = canvas.width * canvas.height;
    const perimeterPixels = Math.max(1, canvas.width * 2 + Math.max(0, canvas.height - 2) * 2);
    let residualWhitePixels = 0;
    let opaqueEdgePixels = 0;

    for (let y = 0; y < canvas.height; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        const pixelIndex = (y * canvas.width + x) * 4;
        const alpha = pixels[pixelIndex + 3];
        if (alpha <= ALPHA_THRESHOLD) {
          continue;
        }
        const red = pixels[pixelIndex];
        const green = pixels[pixelIndex + 1];
        const blue = pixels[pixelIndex + 2];
        const maximum = Math.max(red, green, blue);
        const minimum = Math.min(red, green, blue);
        const brightness = (red + green + blue) / 3;
        if (alpha >= 220 && brightness >= 245 && maximum - minimum <= 12) {
          residualWhitePixels += 1;
        }
        if (x === 0 || y === 0 || x === canvas.width - 1 || y === canvas.height - 1) {
          opaqueEdgePixels += 1;
        }
      }
    }

    const whiteRatio = residualWhitePixels / Math.max(1, totalPixels);
    const edgeRatio = opaqueEdgePixels / perimeterPixels;
    if (whiteRatio >= QUALITY_WHITE_RATIO_WARNING) {
      return { valid: false, message: "⚠ 可能仍有白底", whiteRatio: whiteRatio, edgeRatio: edgeRatio };
    }
    if (edgeRatio >= QUALITY_EDGE_RATIO_WARNING) {
      return { valid: false, message: "⚠ 來源內容碰到格線，請預覽", whiteRatio: whiteRatio, edgeRatio: edgeRatio };
    }
    return { valid: true, message: "✓ 邊緣已清理", whiteRatio: whiteRatio, edgeRatio: edgeRatio };
  }

  function resizeSticker(canvas) {
    const exportPreset = getExportPreset();
    const boundedScale = Math.min(
      exportPreset.maxWidth / canvas.width,
      exportPreset.maxHeight / canvas.height
    );
    const scale = exportPreset.lineCompliant
      ? Math.min(1, boundedScale)
      : Math.min(exportPreset.scale, boundedScale);
    const width = Math.max(1, Math.round(canvas.width * scale));
    const height = Math.max(1, Math.round(canvas.height * scale));

    if (width === canvas.width && height === canvas.height) {
      return canvas;
    }

    const resizedCanvas = document.createElement("canvas");
    resizedCanvas.width = width;
    resizedCanvas.height = height;
    const context = resizedCanvas.getContext("2d", { willReadFrequently: true });
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.clearRect(0, 0, width, height);
    context.drawImage(canvas, 0, 0, width, height);
    return resizedCanvas;
  }

  function validateSticker(blob, width, height) {
    if (!blob || blob.type !== "image/png") {
      return { valid: false, message: "⚠ 格式異常" };
    }
    if (!getExportPreset().lineCompliant) {
      return { valid: true, message: getExportPreset().label + "・非 LINE 上架檔" };
    }
    if (!state.sourceHasTransparency && !state.removeLightBackground) {
      return { valid: false, message: "⚠ 保留白底，LINE 需透明背景" };
    }
    if (width > MAX_STICKER_WIDTH || height > MAX_STICKER_HEIGHT) {
      return { valid: false, message: "⚠ 尺寸超限，需調整" };
    }
    if (blob.size > MAX_STICKER_BYTES) {
      return { valid: false, message: "⚠ 檔案超過 1 MB" };
    }
    return { valid: true, message: "✓ 可用於 LINE" };
  }

  function getStickerFilename(index) {
    const suffix = state.exportResolution === "hd" ? "_hd" : state.exportResolution === "original" ? "_master" : "";
    return "sticker_" + String(index + 1).padStart(2, "0") + suffix + ".png";
  }

  function renderResults() {
    elements.stickerGrid.replaceChildren();
    const warningCount = state.stickers.filter(function (sticker) { return !sticker.quality.valid; }).length;
    elements.resultsCount.textContent = "已完成 " + state.stickers.length + " / " + state.selectedCount + " 張" +
      (warningCount ? "・" + warningCount + " 張建議預覽" : "・邊緣檢查通過");

    state.stickers.forEach(function (sticker, index) {
      const card = document.createElement("article");
      card.className = "sticker-card";
      card.setAttribute("role", "listitem");

      const imageWrap = document.createElement("div");
      imageWrap.className = "sticker-image-wrap checkerboard";

      const image = document.createElement("img");
      image.className = "sticker-image";
      image.src = sticker.url;
      image.alt = "貼圖 " + String(index + 1).padStart(2, "0") + " 預覽";
      image.loading = "lazy";

      const number = document.createElement("span");
      number.className = "sticker-number";
      number.textContent = String(index + 1).padStart(2, "0");

      imageWrap.append(image, number);

      const meta = document.createElement("div");
      meta.className = "sticker-meta";

      const fileDetails = document.createElement("div");
      fileDetails.className = "sticker-file-details";

      const filename = document.createElement("strong");
      filename.className = "sticker-filename";
      filename.textContent = sticker.filename;

      const dimensions = document.createElement("span");
      dimensions.className = "sticker-dimensions";
      dimensions.textContent = sticker.width + " × " + sticker.height + " px";
      fileDetails.append(filename, dimensions);

      const check = document.createElement("span");
      check.className = "sticker-check";
      if (!sticker.valid) {
        check.classList.add("is-warning");
      }
      check.textContent = sticker.validation.message;
      check.setAttribute("aria-label", "合規狀態：" + sticker.validation.message);

      const quality = document.createElement("span");
      quality.className = "sticker-quality";
      if (!sticker.quality.valid) {
        quality.classList.add("is-warning");
      }
      quality.textContent = sticker.quality.message;
      quality.setAttribute("aria-label", "裁切品質：" + sticker.quality.message);

      meta.append(fileDetails, check, quality);

      const actions = document.createElement("div");
      actions.className = "sticker-actions";

      const previewButton = document.createElement("button");
      previewButton.className = "small-button";
      previewButton.type = "button";
      previewButton.textContent = "預覽";
      previewButton.addEventListener("click", function () {
        openPreview(index);
      });

      const downloadButton = document.createElement("button");
      downloadButton.className = "small-button";
      downloadButton.type = "button";
      downloadButton.textContent = "下載 PNG";
      downloadButton.addEventListener("click", function () {
        downloadSticker(index);
      });

      actions.append(previewButton, downloadButton);
      card.append(imageWrap, meta, actions);
      elements.stickerGrid.append(card);
    });

    updateDownloadAllButton();
  }

  function updateDownloadAllButton() {
    if (!elements.downloadAllButton) {
      return;
    }

    const readyCount = state.stickers.length;
    elements.downloadAllButton.disabled = readyCount === 0 || state.isProcessing;
    elements.downloadAllLabel.textContent = readyCount
      ? "下載 ZIP（" + readyCount + " 張 PNG）"
      : "下載 ZIP（所有 PNG）";
  }

  function openPreview(index) {
    const sticker = state.stickers[index];
    if (!sticker) {
      return;
    }

    elements.previewTitle.textContent = "貼圖 " + String(index + 1).padStart(2, "0") + " 預覽";
    elements.previewImage.src = sticker.url;
    elements.previewImage.alt = "貼圖 " + String(index + 1).padStart(2, "0") + " 預覽";

    if (typeof elements.previewDialog.showModal === "function") {
      elements.previewDialog.showModal();
    } else {
      elements.previewDialog.setAttribute("open", "");
    }
  }

  function closePreview() {
    elements.previewImage.removeAttribute("src");
    if (typeof elements.previewDialog.close === "function") {
      elements.previewDialog.close();
    } else {
      elements.previewDialog.removeAttribute("open");
    }
  }

  function downloadSticker(index) {
    const sticker = state.stickers[index];
    if (!sticker) {
      return;
    }

    triggerDownload(sticker.blob, sticker.filename);
  }

  async function downloadAllStickers() {
    if (!state.stickers.length || state.isProcessing) {
      return;
    }

    elements.downloadAllButton.disabled = true;
    elements.downloadAllLabel.textContent = "正在打包 ZIP…";

    try {
      const zipBlob = await createZipBlob(state.stickers);
      const filename = "LINE_Stickers_" + String(state.selectedCount).padStart(2, "0") + ".zip";
      triggerDownload(zipBlob, filename);
    } catch (error) {
      console.error(error);
      showError("ZIP 建立失敗，請稍後再試。", elements.errorMessage);
    } finally {
      updateDownloadAllButton();
    }
  }

  async function createZipBlob(stickers) {
    const encoder = new TextEncoder();
    const date = new Date();
    const dosDateTime = getDosDateTime(date);
    let offset = 0;
    const localParts = [];
    const centralParts = [];

    for (let index = 0; index < stickers.length; index += 1) {
      const sticker = stickers[index];
      const nameBytes = encoder.encode(sticker.filename);
      const data = new Uint8Array(await sticker.blob.arrayBuffer());
      const crc = calculateCrc32(data);
      const localHeader = new Uint8Array(30 + nameBytes.length);
      const localView = new DataView(localHeader.buffer);

      localView.setUint32(0, 0x04034b50, true);
      localView.setUint16(4, 20, true);
      localView.setUint16(6, 0, true);
      localView.setUint16(8, 0, true);
      localView.setUint16(10, dosDateTime.time, true);
      localView.setUint16(12, dosDateTime.date, true);
      localView.setUint32(14, crc, true);
      localView.setUint32(18, data.length, true);
      localView.setUint32(22, data.length, true);
      localView.setUint16(26, nameBytes.length, true);
      localView.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);
      localParts.push(localHeader, data);

      const centralHeader = new Uint8Array(46 + nameBytes.length);
      const centralView = new DataView(centralHeader.buffer);
      centralView.setUint32(0, 0x02014b50, true);
      centralView.setUint16(4, 20, true);
      centralView.setUint16(6, 20, true);
      centralView.setUint16(8, 0, true);
      centralView.setUint16(10, 0, true);
      centralView.setUint16(12, dosDateTime.time, true);
      centralView.setUint16(14, dosDateTime.date, true);
      centralView.setUint32(16, crc, true);
      centralView.setUint32(20, data.length, true);
      centralView.setUint32(24, data.length, true);
      centralView.setUint16(28, nameBytes.length, true);
      centralView.setUint16(30, 0, true);
      centralView.setUint16(32, 0, true);
      centralView.setUint16(34, 0, true);
      centralView.setUint16(36, 0, true);
      centralView.setUint32(38, 0, true);
      centralView.setUint32(42, offset, true);
      centralHeader.set(nameBytes, 46);
      centralParts.push(centralHeader);
      offset += localHeader.length + data.length;
    }

    const centralOffset = offset;
    const centralSize = centralParts.reduce(function (total, part) {
      return total + part.length;
    }, 0);
    const endOfCentralDirectory = new Uint8Array(22);
    const endView = new DataView(endOfCentralDirectory.buffer);
    endView.setUint32(0, 0x06054b50, true);
    endView.setUint16(4, 0, true);
    endView.setUint16(6, 0, true);
    endView.setUint16(8, stickers.length, true);
    endView.setUint16(10, stickers.length, true);
    endView.setUint32(12, centralSize, true);
    endView.setUint32(16, centralOffset, true);
    endView.setUint16(20, 0, true);

    return new Blob(localParts.concat(centralParts, [endOfCentralDirectory]), { type: "application/zip" });
  }

  function getDosDateTime(date) {
    return {
      time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
      date: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
    };
  }

  function calculateCrc32(bytes) {
    let crc = 0xffffffff;
    for (let index = 0; index < bytes.length; index += 1) {
      crc ^= bytes[index];
      for (let bit = 0; bit < 8; bit += 1) {
        crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = "noopener";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function resetApp() {
    closePreview();
    clearStickers();
    resetSourceState();
    state.isProcessing = false;
    state.phraseLines = createPhraseLines();
    state.autoSeamCleanup = true;
    state.backgroundCleanupMode = "auto";
    elements.imageInput.value = "";
    elements.sourceThumbnail.removeAttribute("src");
    elements.sourceFileName.textContent = "—";
    elements.removeLightBackground.checked = true;
    elements.removeLightBackground.disabled = false;
    elements.autoSeamCleanup.checked = true;
    elements.backgroundCleanupModeInputs.forEach(function (input) {
      input.checked = input.value === "auto";
      input.disabled = false;
      input.closest(".cleanup-mode-option").classList.toggle("is-selected", input.checked);
    });
    updateCleanupControls();
    elements.fileStatus.textContent = "尚未選擇圖片";
    elements.imageSummary.hidden = true;
    elements.resultsSection.hidden = true;
    elements.cropPreviewSection.hidden = true;
    elements.progressPanel.hidden = true;
    elements.ratioWarning.hidden = true;
    clearError();
    updateProgress(0, 0, "準備中…");
    setStickerCount(DEFAULT_STICKER_COUNT, false);
    renderPhraseEditor();
    updateCropButton();
    updateDownloadAllButton();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetSourceState() {
    revokeSourceObjectUrl();
    state.sourceFile = null;
    state.sourceImage = null;
    state.sourceCanvas = null;
    state.sourceAnalysis = null;
    state.sourceHasTransparency = false;
    state.gridLinesX = null;
    state.gridLinesY = null;
    state.activeGridLineLabel = "";
    state.removeLightBackground = true;
    state.autoSeamCleanup = true;
    state.backgroundCleanupMode = "auto";
    elements.cropPreviewSection.hidden = true;
    elements.sourceDimensions.textContent = "—";
    elements.sourceFileSize.textContent = "—";
    elements.sourceTransparency.textContent = "—";
    elements.sourceGrid.textContent = "—";
    elements.backgroundNote.textContent = "";
    elements.gridOffsetLabel.textContent = "確認圖片內的網格，再拖曳格線微調。";
    elements.removeLightBackground.checked = true;
    elements.removeLightBackground.disabled = false;
    elements.autoSeamCleanup.checked = true;
    elements.backgroundCleanupModeInputs.forEach(function (input) {
      input.checked = input.value === "auto";
      input.disabled = false;
      input.closest(".cleanup-mode-option").classList.toggle("is-selected", input.checked);
    });
    updateCleanupControls();
    setSourceWorkspaceState(false);
  }

  function setSourceWorkspaceState(hasSourceImage) {
    document.body.classList.toggle("has-source-image", hasSourceImage);
    elements.uploadZoneTitle.textContent = hasSourceImage ? "更換圖片" : "選擇圖片";
    elements.uploadZoneHint.textContent = hasSourceImage
      ? "選擇另一張規則排列的大圖"
      : "拖曳檔案至此，或直接選取";
  }

  function removeSourceImage() {
    clearStickers();
    resetSourceState();
    elements.imageInput.value = "";
    elements.sourceThumbnail.removeAttribute("src");
    elements.sourceFileName.textContent = "—";
    elements.fileStatus.textContent = "尚未選擇圖片";
    elements.imageSummary.hidden = true;
    elements.resultsSection.hidden = true;
    elements.ratioWarning.hidden = true;
    clearError();
    updateCropButton();
    updateDownloadAllButton();
  }

  function clearStickers() {
    state.stickers.forEach(function (sticker) {
      URL.revokeObjectURL(sticker.url);
    });
    state.stickers = [];
    elements.stickerGrid.replaceChildren();
  }

  function revokeSourceObjectUrl() {
    if (state.sourceObjectUrl) {
      URL.revokeObjectURL(state.sourceObjectUrl);
      state.sourceObjectUrl = null;
    }
  }

  function updateProgress(completed, total, text) {
    elements.progressText.textContent = text;
    elements.progressCount.textContent = completed + " / " + total;
    elements.progressBar.style.width = total ? (completed / total) * 100 + "%" : "0%";
  }

  function showError(message, target) {
    const element = target || elements.errorMessage;
    element.textContent = message;
    element.hidden = false;
  }

  function clearError() {
    elements.errorMessage.textContent = "";
    elements.errorMessage.hidden = true;
  }

  function formatDimensions(width, height) {
    return width.toLocaleString("en-US") + " × " + height.toLocaleString("en-US") + " px";
  }

  function formatBytes(bytes) {
    if (bytes < 1024) {
      return bytes + " B";
    }
    if (bytes < 1024 * 1024) {
      return (bytes / 1024).toFixed(1) + " KB";
    }
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  function canvasToBlob(canvas, type) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Canvas could not be converted to a Blob."));
        }
      }, type);
    });
  }

  function nextFrame() {
    return new Promise(function (resolve) {
      window.requestAnimationFrame(resolve);
    });
  }

  window.StickerMaker = Object.freeze({
    STICKER_CONFIGS: STICKER_CONFIGS,
    DEFAULT_STICKER_COUNT: DEFAULT_STICKER_COUNT,
    validateImageRatio: validateImageRatio,
    validateSticker: validateSticker,
    resizeSticker: resizeSticker,
    trimTransparentArea: trimTransparentArea,
    formatBytes: formatBytes
  });
})();
