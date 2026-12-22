/* NA170G formative quizzes: scored in the browser, nothing sent anywhere.

   The build (scripts/build_site.py) writes each quiz page with the questions as HTML and the
   key as JSON in <script id="quiz-data">. Students' answers are kept only in their own browser
   (localStorage), so they can leave and come back. Quizzes do not count towards the grade, so
   the key being readable in the page source is acceptable (platform design, 9 Oct 2026). */
(function () {
  "use strict";
  var el = document.getElementById("quiz-data");
  if (!el) return;
  var data = JSON.parse(el.textContent);
  var PREFIX = "na170g_" + data.term + "_quiz_";

  function save(id, value) { try { localStorage.setItem(PREFIX + id, JSON.stringify(value)); } catch (e) {} }
  function load(id) { try { return JSON.parse(localStorage.getItem(PREFIX + id)); } catch (e) { return null; } }
  function forget(id) { try { localStorage.removeItem(PREFIX + id); } catch (e) {} }

  // Read the student's answer from the form; null means "nothing chosen yet".
  function readAnswer(sec, item) {
    if (item.type === "true_false" || item.type === "single_choice") {
      var c = sec.querySelector("input[type=radio]:checked");
      if (!c) return null;
      return item.type === "true_false" ? c.value === "true" : parseInt(c.value, 10);
    }
    if (item.type === "multiple_answer") {
      var picked = [];
      sec.querySelectorAll("input[type=checkbox]").forEach(function (b) { if (b.checked) picked.push(parseInt(b.value, 10)); });
      return picked.length ? picked : null;
    }
    if (item.type === "matching") {
      var vals = [], missing = false;
      sec.querySelectorAll("select").forEach(function (s) { vals.push(s.value); if (!s.value) missing = true; });
      return missing ? null : vals;
    }
    if (item.type === "open") {
      var t = sec.querySelector("textarea").value;
      return t.trim() ? t : null;
    }
    return null;
  }

  // Put a saved answer back into the form.
  function writeAnswer(sec, item, ans) {
    if (item.type === "true_false" || item.type === "single_choice") {
      var v = item.type === "true_false" ? String(ans) : String(ans);
      var r = sec.querySelector("input[type=radio][value='" + v + "']");
      if (r) r.checked = true;
    } else if (item.type === "multiple_answer") {
      sec.querySelectorAll("input[type=checkbox]").forEach(function (b) { b.checked = ans.indexOf(parseInt(b.value, 10)) >= 0; });
    } else if (item.type === "matching") {
      sec.querySelectorAll("select").forEach(function (s, i) { s.value = ans[i] || ""; });
    } else if (item.type === "open") {
      sec.querySelector("textarea").value = ans;
    }
  }

  // Compare with the key; returns {ok, key} where key is the correct answer in words.
  function grade(item, ans) {
    if (item.type === "true_false") {
      return { ok: ans === item.answer, key: "Rätt svar: " + (item.answer ? "Sant" : "Falskt") + "." };
    }
    if (item.type === "single_choice") {
      return { ok: ans === item.answer, key: "Rätt svar: " + item.options[item.answer] };
    }
    if (item.type === "multiple_answer") {
      var want = item.answer.slice().sort().join(","), got = ans.slice().sort().join(",");
      return { ok: want === got, key: "Rätta svar: " + item.answer.map(function (i) { return item.options[i]; }).join("; ") };
    }
    if (item.type === "matching") {
      var right = 0;
      item.pairs.forEach(function (p, i) { if (ans[i] === p[1]) right += 1; });
      return { ok: right === item.pairs.length,
               key: right + " av " + item.pairs.length + " par rätt. Rätt matchning: " +
                    item.pairs.map(function (p) { return p[0] + ": " + p[1]; }).join(" · ") };
    }
    return { ok: null, key: "" };
  }

  function show(sec, item, ans) {
    var fb = sec.querySelector(".fb");
    fb.hidden = false;
    fb.className = "fb";
    fb.textContent = "";
    if (item.type === "open") {
      fb.textContent = "Sparat i din webbläsare. Återkoppling på öppna frågor kommer senare under kursen. " +
                       "Jämför under tiden ditt svar med kursboken och modulens föreläsningar.";
      return;
    }
    var g = grade(item, ans);
    fb.classList.add(g.ok ? "right" : "wrong");
    var head = document.createElement("p");
    var b = document.createElement("strong");
    b.textContent = g.ok ? "Rätt. " : "Inte helt rätt. ";
    head.appendChild(b);
    head.appendChild(document.createTextNode(g.key));
    fb.appendChild(head);
    if (item.feedback) {
      var p = document.createElement("p");
      p.textContent = item.feedback;
      fb.appendChild(p);
    }
  }

  function updateScore() {
    var total = 0, right = 0, done = 0;
    Object.keys(data.items).forEach(function (id) {
      var item = data.items[id];
      if (item.type === "open") return;
      total += 1;
      var s = load(id);
      if (s && s.answer !== null && s.answer !== undefined) { done += 1; if (grade(item, s.answer).ok) right += 1; }
    });
    var out = document.getElementById("score");
    if (out) out.textContent = "Rätt på " + right + " av " + total + " självrättande frågor (" + done + " besvarade).";
  }

  document.querySelectorAll("section.q").forEach(function (sec) {
    var id = sec.getAttribute("data-id");
    var item = data.items[id];
    if (!item) return;
    var btn = sec.querySelector("button.check");
    btn.addEventListener("click", function () {
      var ans = readAnswer(sec, item);
      if (ans === null) {
        var fb = sec.querySelector(".fb");
        fb.hidden = false; fb.className = "fb"; fb.textContent = item.type === "open" ? "Skriv ett svar först." : "Välj ett svar först.";
        return;
      }
      save(id, { answer: ans });
      show(sec, item, ans);
      updateScore();
    });
    var saved = load(id);
    if (saved && saved.answer !== null && saved.answer !== undefined) {
      writeAnswer(sec, item, saved.answer);
      show(sec, item, saved.answer);
    }
  });

  var reset = document.getElementById("reset");
  if (reset) reset.addEventListener("click", function () {
    Object.keys(data.items).forEach(forget);
    document.querySelectorAll("section.q").forEach(function (sec) {
      sec.querySelectorAll("input").forEach(function (i) { i.checked = false; });
      sec.querySelectorAll("select").forEach(function (s) { s.value = ""; });
      sec.querySelectorAll("textarea").forEach(function (t) { t.value = ""; });
      var fb = sec.querySelector(".fb"); fb.hidden = true; fb.textContent = "";
    });
    updateScore();
  });
  updateScore();
})();
