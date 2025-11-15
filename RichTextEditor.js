class RichTextEditor {
  constructor(container, config) {
    this.container = container;
    // Generate a unique ID if none exists
    if (!this.container.id) {
      this.container.id = "rte-" + Date.now() + "-" + Math.floor(Math.random() * 1000);
    }
    // Merge default config with provided configuration.
    this.config = Object.assign({
      toolbar: {
        basic: true,
        fontSize: true,
        fontFamily: true,
        alignment: { Left: true, Center: true, Right: true, Justify: true },
        indentOutdent: { indent: true, outdent: true },
        list: true,
        media: true,
        table: true,
        clipboard: { cut: true, copy: true, paste: true },
        history: { undo: true, redo: true },
        misc: { fontColor: true, highlight: true, dateTime: true, symbols: true },
        superscriptSubscript: true,
        media: false // default to false unless provided
      },
      submit: false,
      validations: {
        required: false,
        maxCharacters: null,
        maxWords: null
      },
      dimensions: {
        width: '600px',
        height: '200px'
      },
      clearOnRefresh: true
    }, config);
    // Array to store media attachments.
    this.attachments = [];
  }
  
  init() {
    this.container.innerHTML = "";
    this.container.classList.add("rte-container");
   
    this.toolbarEl = document.createElement("div");
    this.toolbarEl.className = "toolbar";
    this.buildToolbar();
    this.container.appendChild(this.toolbarEl);
   
    this.editorWrapper = document.createElement("div");
    this.editorWrapper.className = "editor-wrapper";
    this.editorWrapper.style.height = this.config.dimensions.height;
    this.container.appendChild(this.editorWrapper);
   
    this.editorEl = document.createElement("div");
    this.editorEl.className = "editor";
    this.editorEl.contentEditable = true;
    this.editorEl.style.padding = "20px";
    this.editorWrapper.appendChild(this.editorEl);
   
    this.footerEl = document.createElement("div");
    this.footerEl.className = "footer";
    this.footerEl.style.position = "relative";
   
    this.charCountEl = document.createElement("span");
    this.charCountEl.className = "charCount";
    this.charCountEl.innerText = "0 characters";
    this.footerEl.appendChild(this.charCountEl);
   
    if (this.config.submit) {
      this.submitBtn = document.createElement("button");
      this.submitBtn.className = "submit-btn";
      this.submitBtn.innerText = "Preview";
      this.submitBtn.addEventListener("click", (e) => {
        e.preventDefault();
        const errors = this.validate();
        if (errors.length > 0) {
          alert("Validation Errors:\n" + errors.join("\n"));
          return;
        }
        console.log("Submitted content:", this.getContent());
        localStorage.setItem("rteContent_" + this.container.id, this.getContent());
        this.showPreview();
      });
      this.footerEl.appendChild(this.submitBtn);
    }
   
    this.container.appendChild(this.footerEl);
   
    this.previewBubble = document.createElement("div");
    this.previewBubble.className = "preview-bubble";
    this.previewBubble.style.display = "none";
    let previewHeader = document.createElement("div");
    previewHeader.className = "preview-header";
    let previewTitle = document.createElement("span");
    previewTitle.innerText = "Preview";
    let closeBtn = document.createElement("button");
    closeBtn.className = "close-btn";
    closeBtn.innerText = "×";
    closeBtn.addEventListener("click", () => this.closePreview());
    previewHeader.appendChild(previewTitle);
    previewHeader.appendChild(closeBtn);
    this.previewBubble.appendChild(previewHeader);
    this.bubbleContent = document.createElement("div");
    this.bubbleContent.className = "bubbleContent";
    this.previewBubble.appendChild(this.bubbleContent);
    document.body.appendChild(this.previewBubble);
   
    if (this.config.toolbar.media) {
      const mediaTypes = ["image", "pdf", "doc", "mp4"];
      mediaTypes.forEach(type => {
        let fileInput = document.createElement("input");
        fileInput.type = "file";
        fileInput.id = this.container.id + "_file" + capitalize(type);
        if (type === "image") {
          fileInput.accept = "image/*";
        } else if (type === "pdf") {
          fileInput.accept = "application/pdf";
        } else if (type === "doc") {
          fileInput.accept = "application/msword, application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        } else if (type === "mp4") {
          fileInput.accept = "video/mp4";
        }
        fileInput.style.display = "none";
        fileInput.addEventListener("change", (e) => this.handleFileInput(e, type));
        this.container.appendChild(fileInput);
      });
    }
   
    this.attachEvents();
   
    this.editorEl.addEventListener("input", () => this.autoResize());
    if (this.config.clearOnRefresh) {
      localStorage.removeItem("rteContent_" + this.container.id);
    } else {
      const savedContent = localStorage.getItem("rteContent_" + this.container.id);
      if (savedContent) {
        this.editorEl.innerHTML = savedContent;
        this.updateCharCount();
      }
    }
  }
  
  autoResize() {
    this.editorWrapper.style.height = "auto";
    let newHeight = this.editorEl.scrollHeight + 16;
    let maxHeight = window.innerHeight - 100;
    if(newHeight > maxHeight) {
      newHeight = maxHeight;
      this.editorWrapper.style.overflowY = "auto";
    } else {
      this.editorWrapper.style.overflowX = "hidden";
    }
    this.editorWrapper.style.height = newHeight + "px";
  }
  
  buildToolbar() {
    // History (undo/redo)
    if (this.config.toolbar.history) {
      if (this.config.toolbar.history.undo)
        this.toolbarEl.appendChild(this.createButton("↺", () => document.execCommand("undo"), "Undo"));
      if (this.config.toolbar.history.redo)
        this.toolbarEl.appendChild(this.createButton("↻", () => document.execCommand("redo"), "Redo"));
    }
   
    // Clipboard (cut, copy, paste)
    if (this.config.toolbar.clipboard) {
      if (this.config.toolbar.clipboard.cut)
        this.toolbarEl.appendChild(this.createButton("✂️", () => this.handleCut(), "Cut"));
      if (this.config.toolbar.clipboard.copy)
        this.toolbarEl.appendChild(this.createButton("📄", () => this.handleCopy(), "Copy"));
      if (this.config.toolbar.clipboard.paste)
        this.toolbarEl.appendChild(this.createButton("📋", () => this.handlePasteButton(), "Paste"));
    }
     
    // Alignment
    if (this.config.toolbar.alignment) {
      if (this.config.toolbar.alignment.Left)
        this.toolbarEl.appendChild(this.createButton("⇤", () => document.execCommand("justifyLeft", false, null), "Left Align"));
      if (this.config.toolbar.alignment.Center)
        this.toolbarEl.appendChild(this.createButton("⇆", () => document.execCommand("justifyCenter", false, null), "Center Align"));
      if (this.config.toolbar.alignment.Right)
        this.toolbarEl.appendChild(this.createButton("⇥", () => document.execCommand("justifyRight", false, null), "Right Align"));
      if (this.config.toolbar.alignment.Justify)
        this.toolbarEl.appendChild(this.createButton("≡", () => document.execCommand("justifyFull", false, null), "Justify"));
    }
   
    // Basic formatting
    if (this.config.toolbar.basic) {
      this.toolbarEl.appendChild(this.createButton("B", () => document.execCommand("bold", false, null), "Bold"));
      this.toolbarEl.appendChild(this.createButton("I", () => document.execCommand("italic", false, null), "Italic"));
      this.toolbarEl.appendChild(this.createButton("U", () => document.execCommand("underline", false, null), "Underline"));
      this.toolbarEl.appendChild(this.createButton("S", () => document.execCommand("strikethrough", false, null), "Strikethrough"));
      if (this.config.toolbar.superscriptSubscript) {
        this.toolbarEl.appendChild(this.createButton("x²", () => document.execCommand("superscript", false, null), "Superscript"));
        this.toolbarEl.appendChild(this.createButton("x₂", () => document.execCommand("subscript", false, null), "Subscript"));
      }
      this.toolbarEl.appendChild(this.createButton("A↑", () => this.transformText("uppercase"), "Uppercase"));
      this.toolbarEl.appendChild(this.createButton("a↓", () => this.transformText("lowercase"), "Lowercase"));
    }
     
    // Indent/Outdent buttons with updated arrow symbols
    if (this.config.toolbar.indentOutdent) {
      if (this.config.toolbar.indentOutdent.indent)
        this.toolbarEl.appendChild(this.createButton("→", () => document.execCommand("indent", false, null), "Indent"));
      if (this.config.toolbar.indentOutdent.outdent)
        this.toolbarEl.appendChild(this.createButton("←", () => document.execCommand("outdent", false, null), "Outdent"));
    }
    
    // Font Size dropdown
    if (this.config.toolbar.fontSize) {
      let fsSelect = document.createElement("select");
      fsSelect.className = "dropdown";
      fsSelect.title = "Font Size";
      let defOpt = document.createElement("option");
      defOpt.value = "";
      defOpt.disabled = true;
      defOpt.selected = true;
      defOpt.innerText = "Font Size";
      fsSelect.appendChild(defOpt);
      [8,9,10,11,12,14,16,18,20,22,24].forEach(size => {
        let opt = document.createElement("option");
        opt.value = size;
        opt.innerText = size;
        fsSelect.appendChild(opt);
      });
      fsSelect.addEventListener("change", () => this.setFontSize(fsSelect.value));
      this.toolbarEl.appendChild(fsSelect);
    }
    
    // Font Family dropdown with "Verdana" added
    if (this.config.toolbar.fontFamily) {
      let ffSelect = document.createElement("select");
      ffSelect.className = "dropdown";
      ffSelect.title = "Font Family";
      let defOpt = document.createElement("option");
      defOpt.value = "";
      defOpt.disabled = true;
      defOpt.selected = true;
      defOpt.innerText = "Font Family";
      ffSelect.appendChild(defOpt);
      ["Arial", "Times New Roman", "Courier New", "Georgia", "Verdana"].forEach(fam => {
        let opt = document.createElement("option");
        opt.value = fam;
        opt.innerText = fam;
        ffSelect.appendChild(opt);
      });
      ffSelect.addEventListener("change", () => document.execCommand("fontName", false, ffSelect.value));
      this.toolbarEl.appendChild(ffSelect);
    }
    
    // Miscellaneous tools
    if (this.config.toolbar.misc) {
      if (this.config.toolbar.misc.fontColor) {
        let colorSpan = document.createElement("span");
        colorSpan.className = "toolbar-btn";
        colorSpan.title = "Font Color";
        colorSpan.innerText = "A";
        let colorInput = document.createElement("input");
        colorInput.type = "color";
        colorInput.style.marginLeft = "4px";
        colorInput.addEventListener("change", () => {
          document.execCommand("foreColor", false, colorInput.value);
        });
        colorSpan.appendChild(colorInput);
        this.toolbarEl.appendChild(colorSpan);
      }
      if (this.config.toolbar.misc.highlight) {
        let highlightSpan = document.createElement("span");
        highlightSpan.className = "toolbar-btn";
        highlightSpan.title = "Highlight";
        highlightSpan.innerText = "🖌️";
        let highlightInput = document.createElement("input");
        highlightInput.type = "color";
        highlightInput.style.marginLeft = "4px";
        highlightInput.addEventListener("change", () => {
          document.execCommand("hiliteColor", false, highlightInput.value);
        });
        highlightSpan.appendChild(highlightInput);
        this.toolbarEl.appendChild(highlightSpan);
      }
      if (this.config.toolbar.misc.dateTime) {
        this.toolbarEl.appendChild(this.createButton("📅", () => {
          let now = new Date();
          document.execCommand("insertText", false, now.toLocaleString());
        }, "Insert Date/Time"));
      }
      if (this.config.toolbar.misc.symbols) {
        let symbolsSelect = this.createDropdown(["✓", "©", "®", "€", "¥", "∑", "∞", "₹"], "Symbols", (symbol) => {
          document.execCommand("insertText", false, symbol);
        });
        this.toolbarEl.appendChild(symbolsSelect);
      }
    }
    
    // List Style dropdown with expanded options (including arrow and diamond).
    if (this.config.toolbar.list) {
      let listSelect = document.createElement("select");
      listSelect.className = "dropdown";
      listSelect.title = "List Style (Ctrl+Shift+L: Bullets, Ctrl+Shift+N: Numbering)";
      
      let defOpt = document.createElement("option");
      defOpt.value = "";
      defOpt.disabled = true;
      defOpt.selected = true;
      defOpt.innerText = "List Style";
      listSelect.appendChild(defOpt);
      
      const listOpts = [
         { value: "none", label: "No List" },
         { value: "ul-disc", label: "● (Solid)" },
         { value: "ul-circle", label: "○ (Hollow)" },
         { value: "ul-square", label: "■ (Square)" },
         { value: "ul-arrow", label: "➤ (Arrow)" },
         { value: "ul-diamond", label: "♦ (Diamond)" },
         { value: "ol-decimal", label: "1,2,3 (Decimal)" },
         { value: "ol-nested", label: "1.1,1.2 (Nested)" },
         { value: "ol-upper-roman", label: "Ⅰ,Ⅱ,Ⅲ (Upper Roman)" },
         { value: "ol-upper-alpha", label: "A,B,C (Upper Alpha)" },
         { value: "ol-lower-roman", label: "ⅰ,ⅱ,ⅲ (Lower Roman)" },
         { value: "ol-lower-alpha", label: "a,b,c (Lower Alpha)" }
      ];
      
      listOpts.forEach(optData => {
        let opt = document.createElement("option");
        opt.value = optData.value;
        opt.innerText = optData.label;
        listSelect.appendChild(opt);
      });
      
      listSelect.addEventListener("change", () => this.applyListStyle(listSelect.value));
      this.toolbarEl.appendChild(listSelect);
    }
    
    // Media insertion: image/pdf/mp4/doc
    if (this.config.toolbar.media) {
      const mediaTypes = ["image", "pdf", "doc", "mp4"];
      mediaTypes.forEach(type => {
        let mediaGroup = document.createElement("div");
        mediaGroup.className = "media-group";
        let btn = this.createButton(
          (type === "image") ? "🖼️" :
          (type === "pdf") ? "📕" :
          (type === "doc") ? "📄" : "🎞️",
          () => this.toggleMediaDropdown(type),
          `Insert ${type.toUpperCase()}`
        );
        mediaGroup.appendChild(btn);
        
        let ddBtn = document.createElement("button");
        ddBtn.className = "dropdown-btn";
        ddBtn.innerText = "▾";
        ddBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.toggleMediaDropdown(type);
        });
        mediaGroup.appendChild(ddBtn);
        
        let menu = document.createElement("div");
        menu.className = "dropdown-menu";
        menu.id = this.container.id + "_dropdown_" + type;
        let browseItem = document.createElement("div");
        browseItem.className = "dropdown-item";
        browseItem.innerText = "Browse";
        browseItem.addEventListener("click", (e) => {
          e.stopPropagation();
          document.getElementById(this.container.id + "_file" + capitalize(type)).click();
          this.closeAllDropdowns();
        });
        menu.appendChild(browseItem);
        let urlItem = document.createElement("div");
        urlItem.className = "dropdown-item";
        urlItem.innerText = "Insert via URL";
        urlItem.addEventListener("click", (e) => {
          e.stopPropagation();
          this.insertMediaURL(type);
          this.closeAllDropdowns();
        });
        menu.appendChild(urlItem);
        mediaGroup.appendChild(menu);
        this.toolbarEl.appendChild(mediaGroup);
      });
    }
    
    // Table insertion with updated symbol.
    if (this.config.toolbar.table) {
      this.toolbarEl.appendChild(this.createButton("▦", () => this.insertTable(), "Insert Table"));
    }
  }
   
  attachEvents() {
    this.editorEl.addEventListener("keyup", () => {
      this.updateCharCount();
      localStorage.setItem("rteContent_" + this.container.id, this.editorEl.innerHTML);
    });
    
    // Robust asynchronous paste handler.
    this.editorEl.addEventListener("paste", async (e) => {
      let clipboardData = e.clipboardData || window.clipboardData;
      let imageHandled = false;
      
      // Check clipboardData.items for image files.
      if (clipboardData && clipboardData.items) {
        for (let i = 0; i < clipboardData.items.length; i++) {
          let item = clipboardData.items[i];
          if (item.type.indexOf("image") !== -1) {
            e.preventDefault();
            imageHandled = true;
            let file = item.getAsFile();
            if (file) {
              let reader = new FileReader();
              reader.onload = (event) => {
                let base64Img = event.target.result;
                let imgHTML = `<img src="${base64Img}" alt="Pasted Image" style="max-width:100%; height:auto;">`;
                document.execCommand("insertHTML", false, imgHTML);
                this.attachments.push({ type: "image", dataURL: base64Img, filename: file.name });
              };
              reader.readAsDataURL(file);
            }
          }
        }
      }
      
      // Fallback using the Clipboard API.
      if (!imageHandled && navigator.clipboard && navigator.clipboard.read) {
        try {
          const items = await navigator.clipboard.read();
          for (const clipboardItem of items) {
            for (const type of clipboardItem.types) {
              if (type.indexOf("image") !== -1) {
                e.preventDefault();
                imageHandled = true;
                const blob = await clipboardItem.getType(type);
                let reader = new FileReader();
                reader.onload = (event) => {
                  let base64Img = event.target.result;
                  let imgHTML = `<img src="${base64Img}" alt="Pasted Image" style="max-width:100%; height:auto;">`;
                  document.execCommand("insertHTML", false, imgHTML);
                  this.attachments.push({ type: "image", dataURL: base64Img, filename: "pasted-image" });
                };
                reader.readAsDataURL(blob);
                break;
              }
            }
            if (imageHandled) break;
          }
        } catch (err) {
          console.error("Error reading clipboard using async API:", err);
        }
      }
      
      if (imageHandled) return;
      
      // Process HTML or plain text.
      if (clipboardData) {
        let htmlData = clipboardData.getData("text/html");
        let textData = clipboardData.getData("text/plain");
        if (htmlData) {
          e.preventDefault();
          let cleanHTML = DOMPurify.sanitize(htmlData, {
            ALLOWED_TAGS: ["a","b","i","u","em","strong","p","br","div","span",
                           "ul","ol","li","table","tr","td","th","thead","tbody","tfoot",
                           "h1","h2","h3","h4","h5","h6","img","o:p","font"],
            ALLOWED_ATTR: ["style","class","href","target","src","alt","width","height","face"],
            ALLOWED_URI_REGEXP: /^(?:(?:https?|data):)/i
          });
          document.execCommand("insertHTML", false, cleanHTML);
        } else if (textData) {
          e.preventDefault();
          let formattedText = (textData.indexOf('\n') !== -1 || textData.indexOf('\t') !== -1)
            ? `<pre style="white-space: pre-wrap;">${textData}</pre>`
            : textData;
          document.execCommand("insertHTML", false, formattedText);
        }
        localStorage.setItem("rteContent_" + this.container.id, this.editorEl.innerHTML);
      }
    });
   
    this.editorEl.addEventListener("keydown", (e) => {
      if (e.key === "Tab") {
        e.preventDefault();
        if (e.shiftKey) {
          document.execCommand("outdent", false, null);
        } else {
          document.execCommand("indent", false, null);
        }
      }
      // Keyboard shortcuts for list insertion.
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "l") {
        e.preventDefault();
        document.execCommand("insertUnorderedList", false, null);
      }
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        document.execCommand("insertOrderedList", false, null);
      }
    });
  }
   
  // Custom clipboard methods
  handleCut() {
    let selection = window.getSelection();
    if (selection.toString()) {
      try {
        navigator.clipboard.writeText(selection.toString());
      } catch(err) {
        document.execCommand("cut", false, null);
      }
      document.execCommand("delete", false, null);
    }
  }
   
  handleCopy() {
    let selection = window.getSelection();
    if (selection.toString()) {
      try {
        navigator.clipboard.writeText(selection.toString());
      } catch(err) {
        document.execCommand("copy", false, null);
      }
    }
  }
   
  async handlePaste() {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        let text = await navigator.clipboard.readText();
        if (text) {
          document.execCommand("insertText", false, text);
          return;
        }
      }
    } catch (err) {
      // Fallback below if async paste fails.
    }
    document.execCommand("paste", false, null);
  }
   
  handlePasteButton() {
    this.handlePaste();
  }
   
  createButton(text, handler, title) {
    let btn = document.createElement("button");
    btn.className = "btn";
    btn.title = title;
    btn.innerText = text;
    btn.addEventListener("click", handler);
    return btn;
  }
   
  createDropdown(options, title, handler) {
    let select = document.createElement("select");
    select.className = "dropdown";
    select.title = title;
   
    let defaultOpt = document.createElement("option");
    defaultOpt.innerText = title;
    defaultOpt.disabled = true;
    defaultOpt.selected = true;
    select.appendChild(defaultOpt);
   
    options.forEach(option => {
      let opt = document.createElement("option");
      opt.innerText = option;
      opt.value = option;
      select.appendChild(opt);
    });
   
    select.addEventListener("change", () => {
      handler(select.value);
      select.selectedIndex = 0;
    });
   
    return select;
  }
   
  closeAllDropdowns() {
    document.querySelectorAll(".dropdown-menu").forEach(menu => {
      menu.style.display = "none";
    });
  }
   
  toggleMediaDropdown(type) {
    const dropdown = document.getElementById(this.container.id + "_dropdown_" + type);
    const currentDisplay = window.getComputedStyle(dropdown).display;
    dropdown.style.display = (currentDisplay === "none") ? "block" : "none";
  }
   
  setFontSize(size) {
    let sel = window.getSelection();
    if (!sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    const selectedText = range.toString();
    const sizeInPx = size * 1.33;
    let spanHTML = selectedText 
      ? `<span style="font-size: ${sizeInPx}pt;">${selectedText}</span>` 
      : `<span style="font-size: ${sizeInPx}pt;">&#8203;</span>`;
    document.execCommand("insertHTML", false, spanHTML);
    localStorage.setItem("rteContent_" + this.container.id, this.editorEl.innerHTML);
  }
   
  insertMediaURL(mediaType) {
    const url = prompt("Enter the " + mediaType.toUpperCase() + " URL:", "http://");
    if (url) {
      if (mediaType === "image") {
        document.execCommand("insertImage", false, url);
        this.attachments.push({ type: "image", dataURL: url, filename: "image-from-url" });
      } else if (mediaType === "mp4") {
        document.execCommand("insertHTML", false, `<div><a href="${url}" download="video-from-url.mp4">Download MP4: video-from-url.mp4</a></div>`);
        this.attachments.push({ type: "mp4", dataURL: url, filename: "video-from-url.mp4" });
      } else if (mediaType === "pdf") {
        document.execCommand("insertHTML", false, `<div><a href="${url}" target="_blank" download="pdf-from-url">Download PDF: pdf-from-url</a></div>`);
        this.attachments.push({ type: "pdf", dataURL: url, filename: "pdf-from-url" });
      } else if (mediaType === "doc") {
        document.execCommand("insertHTML", false, `<div><a href="${url}" target="_blank" download="doc-from-url">Download DOC: doc-from-url</a></div>`);
        this.attachments.push({ type: "doc", dataURL: url, filename: "doc-from-url" });
      }
      localStorage.setItem("rteContent_" + this.container.id, this.editorEl.innerHTML);
    }
  }
   
  handleFileInput(event, type) {
    const file = event.target.files[0];
    if (!file) {
      this.closeAllDropdowns();
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      this.attachments.push({ type: type, dataURL: e.target.result, filename: file.name });
      if (type === "image") {
        let imgHTML = `<img src="${e.target.result}" alt="${file.name}" style="max-width:100%; height:auto;">`;
        document.execCommand("insertHTML", false, imgHTML);
      } else {
        let linkHTML = `<div><a href="${e.target.result}" download="${file.name}">Download ${file.name}</a></div>`;
        document.execCommand("insertHTML", false, linkHTML);
      }
      this.closeAllDropdowns();
      localStorage.setItem("rteContent_" + this.container.id, this.editorEl.innerHTML);
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  }
   
  getCurrentListElement() {
    let sel = window.getSelection();
    if (sel.rangeCount > 0) {
      let node = sel.getRangeAt(0).commonAncestorContainer;
      if (node.nodeType === Node.TEXT_NODE) {
        node = node.parentNode;
      }
      while (node && node !== this.editorEl) {
        if (node.nodeName.toLowerCase() === "ul" || node.nodeName.toLowerCase() === "ol") {
          return node;
        }
        node = node.parentNode;
      }
    }
    return null;
  }
   
  applyListStyle(value) {
    if (!value) return;
   
    if (value === "none") {
      const currentList = this.getCurrentListElement();
      if (currentList) {
        if (currentList.nodeName.toLowerCase() === "ul") {
          document.execCommand("insertUnorderedList", false, null);
        } else if (currentList.nodeName.toLowerCase() === "ol") {
          document.execCommand("insertOrderedList", false, null);
        }
      }
      localStorage.setItem("rteContent_" + this.container.id, this.editorEl.innerHTML);
      return;
    }
   
    if (value.startsWith("ul-")) {
      let currentList = this.getCurrentListElement();
      if (!currentList || currentList.nodeName.toLowerCase() !== "ul") {
        document.execCommand("insertUnorderedList", false, null);
        currentList = this.getCurrentListElement();
      }
      if (currentList) {
        let styleName = value.replace("ul-", "");
        if (styleName === "arrow" || styleName === "diamond") {
          currentList.classList.remove("ul-arrow", "ul-diamond");
          currentList.classList.add("ul-" + styleName);
          // Clear native list style so that CSS takes over.
          currentList.style.listStyleType = "none";
        } else {
          currentList.style.listStyleType = styleName;
          currentList.classList.remove("ul-arrow", "ul-diamond");
        }
        currentList.style.listStylePosition = "inside";
        currentList.style.marginLeft = "20px";
      }
    }
    else if (value.startsWith("ol-")) {
      let currentList = this.getCurrentListElement();
      if (!currentList || currentList.nodeName.toLowerCase() !== "ol") {
        document.execCommand("insertOrderedList", false, null);
        currentList = this.getCurrentListElement();
      }
      if (currentList) {
        if (value === "ol-decimal") {
          currentList.style.listStyleType = "decimal";
        } else if (value === "ol-upper-roman") {
          currentList.style.listStyleType = "upper-roman";
        } else if (value === "ol-upper-alpha") {
          currentList.style.listStyleType = "upper-alpha";
        } else if (value === "ol-lower-alpha") {
          currentList.style.listStyleType = "lower-alpha";
        } else if (value === "ol-lower-roman") {
          currentList.style.listStyleType = "lower-roman";
        } else if (value === "ol-nested") {
          currentList.classList.add("custom-counter");
        }
        currentList.style.listStylePosition = "inside";
        currentList.style.marginLeft = "20px";
      }
    }
   
    localStorage.setItem("rteContent_" + this.container.id, this.editorEl.innerHTML);
  }
   
  insertTable() {
    let rows = prompt("Enter the number of rows for the table:", "2");
    let cols = prompt("Enter the number of columns for the table:", "2");
    rows = parseInt(rows);
    cols = parseInt(cols);
    if (isNaN(rows) || isNaN(cols) || rows < 1 || cols < 1) {
      alert("Invalid input. Please enter valid numbers greater than 0.");
      return;
    }
    let tableHTML = '<table style="width:100%; border-collapse: collapse;" border="1">';
    for (let i = 0; i < rows; i++) {
      tableHTML += "<tr>";
      for (let j = 0; j < cols; j++) {
        tableHTML += "<td>&nbsp;</td>";
      }
      tableHTML += "</tr>";
    }
    tableHTML += "</table>";
    document.execCommand("insertHTML", false, tableHTML);
    localStorage.setItem("rteContent_" + this.container.id, this.editorEl.innerHTML);
  }
   
  validate() {
    let errors = [];
    const content = this.editorEl.innerText.trim();
    if (this.config.validations.required && !content) {
      errors.push("This field is required.");
    }
    if (this.config.validations.maxCharacters && content.length > this.config.validations.maxCharacters) {
      errors.push(`Maximum ${this.config.validations.maxCharacters} characters allowed.`);
    }
    if (this.config.validations.maxWords) {
      const words = content.split(/\s+/);
      if (words.length > this.config.validations.maxWords) {
        errors.push(`Maximum ${this.config.validations.maxWords} words allowed.`);
      }
    }
    return errors;
  }
   
  getContent() {
    return this.editorEl.innerHTML;
  }
   
  showPreview() {
    let previewHTML = '<div>' + this.editorEl.innerHTML + '</div>';
    if (this.attachments.length > 0) {
      previewHTML += '<hr><h3>Media Attachments</h3>';
      console.log("Attachments array:", this.attachments);
      this.attachments.forEach(att => {
        if (att.type === "image") {
          previewHTML += `<div><a href="${att.dataURL}" download="${att.filename}">Download Image: ${att.filename}</a></div>`;
        } else if (att.type === "mp4") {
          previewHTML += `<div><a href="${att.dataURL}" download="${att.filename}">Download MP4: ${att.filename}</a></div>`;
        } else if (att.type === "pdf") {
          previewHTML += `<div><a href="${att.dataURL}" download="${att.filename}">Download PDF: ${att.filename}</a></div>`;
        } else if (att.type === "doc") {
          previewHTML += `<div><a href="${att.dataURL}" download="${att.filename}">Download DOC: ${att.filename}</a></div>`;
        }
      });
    }
    this.bubbleContent.innerHTML = previewHTML;
    this.previewBubble.style.display = "block";
  }
   
  closePreview() {
    this.previewBubble.style.display = "none";
  }
   
  updateCharCount() {
    const text = this.editorEl.innerText.trim();
    this.charCountEl.innerText = text.length + " characters";
  }
   
  transformText(caseType) {
    const selection = window.getSelection();
    if (!selection.rangeCount) return;
    const range = selection.getRangeAt(0);
    const selectedText = range.toString();
    const transformed = (caseType === "uppercase") ? selectedText.toUpperCase() : selectedText.toLowerCase();
    document.execCommand("insertText", false, transformed);
    localStorage.setItem("rteContent_" + this.container.id, this.editorEl.innerHTML);
  }
}
 
function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
