(function () {
  if (document.getElementById("mellenth-os-dock")) return;

  var style = document.createElement("style");
  style.textContent = [
    "#mellenth-os-dock{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:999px;background:rgba(14,7,10,0.92);border:1px solid rgba(255,255,255,0.16);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 12px 36px rgba(0,0,0,0.55);font-family:'Inter',system-ui,sans-serif;max-width:calc(100vw - 24px);overflow-x:auto;scrollbar-width:none;}",
    "#mellenth-os-dock::-webkit-scrollbar{display:none;}",
    "#mellenth-os-dock .ml-dot{width:7px;height:7px;border-radius:999px;background:#e11d2e;flex-shrink:0;margin-left:6px;margin-right:2px;}",
    "#mellenth-os-dock .ml-label{font-family:'JetBrains Mono',monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#9e9296;padding-right:6px;border-right:1px solid rgba(255,255,255,0.14);white-space:nowrap;flex-shrink:0;}",
    "#mellenth-os-dock a{font-size:12px;font-weight:500;color:#f6f3f2;text-decoration:none;padding:6px 10px;border-radius:999px;white-space:nowrap;transition:background .15s,color .15s;flex-shrink:0;}",
    "#mellenth-os-dock a:hover{background:rgba(255,255,255,0.1);color:#fff;}",
    "#mellenth-os-dock a.ml-room{background:#e11d2e;color:#fff;font-weight:600;padding:6px 12px;}",
    "#mellenth-os-dock a.ml-room:hover{background:#ff3040;}",
    "#mellenth-os-dock button.ml-min{background:transparent;border:0;color:#9e9296;cursor:pointer;padding:4px 8px;font-size:12px;border-radius:999px;flex-shrink:0;}",
    "#mellenth-os-dock button.ml-min:hover{color:#fff;background:rgba(255,255,255,0.08);}",
    "@media(max-width:640px){#mellenth-os-dock .ml-label{display:none;}#mellenth-os-dock{bottom:12px;padding:5px 6px;gap:3px;}#mellenth-os-dock a{font-size:11px;padding:5px 8px;}}",
  ].join("");
  document.head.appendChild(style);

  var dock = document.createElement("nav");
  dock.id = "mellenth-os-dock";
  dock.setAttribute("aria-label", "Launch live Mellenth products");

  var expandedHtml =
    '<span class="ml-dot" aria-hidden="true"></span>' +
    '<span class="ml-label">Live Apps</span>' +
    '<a href="/employees" class="ml-room">AI Employees</a>' +
    '<a href="/dare">Break It</a>' +
    '<a href="/prometheus">Prometheus</a>' +
    '<a href="/sentinel">Sentinel</a>' +
    '<a href="/consentarkhe">ConsentArkhe</a>' +
    '<a href="/aqw">AQW</a>' +
    '<a href="/adsc">ADSC</a>' +
    '<a href="/pay">Pay</a>' +
    '<a href="/investor">Data Room</a>' +
    '<button type="button" class="ml-min" aria-label="Hide product dock" title="Minimize">×</button>';

  dock.innerHTML = expandedHtml;

  function bindMin() {
    var btn = dock.querySelector(".ml-min");
    if (!btn) return;
    btn.addEventListener("click", function () {
      dock.innerHTML =
        '<span class="ml-dot" aria-hidden="true"></span>' +
        '<button type="button" class="ml-min" style="color:#f6f3f2;font-weight:600;padding:4px 10px;" aria-label="Open live product dock">Live Apps (5)</button>';
      var openBtn = dock.querySelector("button");
      if (openBtn) {
        openBtn.addEventListener("click", function () {
          dock.innerHTML = expandedHtml;
          bindMin();
        });
      }
    });
  }

  bindMin();
  document.body.appendChild(dock);
})();
