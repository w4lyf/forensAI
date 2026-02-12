// ==UserScript==
// @name         Gemini Image Downloader + Uploader (CORS-SAFE)
// @namespace    http://tampermonkey.net/
// @version      2.1
// @match        https://gemini.google.com/*
// @grant        GM_xmlhttpRequest
// @connect      192.168.29.39
// @connect      googleusercontent.com
// @connect      usercontent.google.com
// ==/UserScript==

(() => {
  'use strict';

  console.log("✅ Gemini Image Downloader running (CORS-safe)");

  const BACKEND_ENDPOINT = "http://192.168.29.39:8000/gemini/result";
  const SENT_KEY = "gemini_sent_hashes";
  const SCAN_INTERVAL = 1000;

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  function getSent() {
    return new Set(JSON.parse(localStorage.getItem(SENT_KEY) || "[]"));
  }

  function saveSent(set) {
    localStorage.setItem(SENT_KEY, JSON.stringify([...set]));
  }

  function hash(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (h << 5) - h + str.charCodeAt(i);
      h |= 0;
    }
    return h.toString();
  }

  function blobToBase64(blob) {
    return new Promise(resolve => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(reader.result.split(",")[1]);
      };
      reader.readAsDataURL(blob);
    });
  }

  function downloadImage(url) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: "GET",
        url,
        responseType: "blob",
        onload: async res => {
          try {
            const base64 = await blobToBase64(res.response);
            resolve({
              base64,
              mime: res.response.type || "image/png"
            });
          } catch (e) {
            reject(e);
          }
        },
        onerror: reject
      });
    });
  }

  function sendToBackend(payload) {
    GM_xmlhttpRequest({
      method: "POST",
      url: BACKEND_ENDPOINT,
      headers: { "Content-Type": "application/json" },
      data: JSON.stringify(payload),
      onload: () => console.log("📤 Image uploaded"),
      onerror: e => console.error("❌ Upload failed", e)
    });
  }

  async function scan() {
    const sent = getSent();

    const imgs = document.querySelectorAll(
      'single-image img[src*="googleusercontent.com"]'
    );

    for (const img of imgs) {
      if (!img.complete) continue;

      const src = img.src;
      const id = hash(src);

      if (sent.has(id)) continue;

      console.log("🖼️ New image detected, downloading...");

      try {
        const { base64, mime } = await downloadImage(src);

        sendToBackend({
          image_base64: base64,
          mime,
          timestamp: Date.now()
        });

        sent.add(id);
        saveSent(sent);
      } catch (e) {
        console.error("❌ Image download failed", e);
      }
    }
  }

  (async () => {
    while (true) {
      await scan();
      await sleep(SCAN_INTERVAL);
    }
  })();

})();
