/*
  The proof beside the form in /admin: a scholar's profile laid out the
  way /board/<slug> renders it (src/pages/board/[slug].astro and
  ProfileSection.astro), so editors see the page they are about to publish.
  Decap exposes React's createElement as window.h and createClass globally;
  plain JS, no build step. Styles: preview.css.
*/
(function () {
  if (!window.CMS) return;
  var h = window.h;

  // Mirrors ALL_JOURNALS in src/lib/scholars.ts.
  var JOURNALS = [
    "AI & Future Society",
    "Journal of Engineering Systems and Applications",
    "Health Nexus",
    "Health Nexus: Digital Health and Medical AI",
    "Climate Sustainability & Global Systems",
    "Journal of Sport and Exercise Studies",
    "Rural Governance & Green Development",
    "Contemporary Review of Political Thought",
    "International Review of Education and Learning Sciences",
    "Journal of Law, Psychology, and Communication Studies",
    "Journal of Social Cognition and Communication",
    "PoliEcoM Administration Review",
    "Global Review of Humanities, Arts, and Society",
    "Journal of Dance and Embodied Structure",
    "Resonance: Journal of Global Music Studies",
    "Three Teachings Studies",
    "Silence",
  ];
  function key(t) {
    return String(t || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
  }
  var BY_KEY = {};
  JOURNALS.forEach(function (j) { BY_KEY[key(j)] = j; });

  // Mirrors journalRoleRank in src/lib/scholars.ts.
  function rank(role) {
    if (/^(editor-in-chief|chair of the)/i.test(role)) return 0;
    if (/^co-editor/i.test(role)) return 1;
    if (/^deputy editor-in-chief/i.test(role)) return 2;
    if (/^executive/i.test(role)) return 3;
    if (/associate editor|^deputy/i.test(role)) return 4;
    if (/editorial board member/i.test(role)) return 5;
    return 6;
  }

  // Journals named exactly by an appointment card title (or its entries),
  // with the role held on each, best role first.
  function appointments(d) {
    var roles = {};
    (d.sections || []).forEach(function (sec) {
      ((sec && sec.items) || []).forEach(function (item) {
        if (!item || item.type !== "card") return;
        [[item.title, (item.meta || [])[0]]]
          .concat((item.entries || []).map(function (e) { return [e.title, e.meta]; }))
          .forEach(function (pair) {
            var j = BY_KEY[key(pair[0])];
            if (j && !(j in roles)) roles[j] = pair[1] || d.role || "";
          });
      });
    });
    return JOURNALS.filter(function (j) { return j in roles; })
      .map(function (j) { return { journal: j, role: roles[j] }; })
      .sort(function (a, b) { return rank(a.role) - rank(b.role); });
  }

  // "Current Appointments" -> "Current appointments"; acronyms keep their case.
  function sentenceCase(t) {
    return t.split(" ").map(function (w, i) {
      return i === 0 || /^[A-Z0-9]{2,}$/.test(w) || /^[A-Z][a-z]*[A-Z]/.test(w) ? w : w.toLowerCase();
    }).join(" ");
  }
  function titleOf(sec) { return sentenceCase(sec.title || "Areas of expertise"); }
  function idShort(label) {
    return label === "Web of Science ResearcherID" ? "Web of Science" : String(label || "").replace(/ Profile$/, "");
  }

  // *Journal* → <i>Journal</i>, the venue convention used in the content files.
  function italics(text) {
    return String(text || "")
      .split(/(\*[^*]+\*)/)
      .map(function (part, i) {
        return /^\*[^*]+\*$/.test(part) ? h("i", { key: i }, part.slice(1, -1)) : part;
      });
  }

  function slugOf(entry, name) {
    var s = entry.get("slug");
    if (s) return s;
    return String(name || "")
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  function heading(title, count) {
    return h("h2", { className: "psec__head" }, title, count !== undefined ? h("span", { className: "psec__n" }, count) : null);
  }

  function publication(item, i) {
    var link = item.link || {};
    return h("li", { key: i },
      h("span", { className: "pubs__label" }, item.label),
      h("div", null,
        h("h3", null, item.title || "未填写题目"),
        item.authors ? h("p", null, italics(item.authors)) : null,
        item.venue ? h("p", { className: "pubs__venue" }, italics(item.venue)) : null,
        link.href ? h("a", { className: "pubs__link", href: link.href }, link.text || link.href) : null
      )
    );
  }

  function card(item, i) {
    return h("div", { className: "pcard" + (item.centered ? " pcard--centre" : ""), key: i },
      item.title ? h("h3", null, item.title) : null,
      item.entries && item.entries.length
        ? h("dl", null, item.entries.map(function (e, j) { return h("div", { key: j }, h("dt", null, e.title), h("dd", null, e.meta)); }))
        : null,
      (item.meta || []).map(function (m, j) { return h("p", { className: "pcard__meta", key: "m" + j }, italics(m)); }),
      (item.text || []).map(function (t, j) { return h("p", { key: "t" + j }, italics(t)); }),
      item.list && item.list.length ? h("ul", null, item.list.map(function (t, j) { return h("li", { key: j }, italics(t)); })) : null
    );
  }

  function section(sec, i) {
    var items = sec.items.filter(Boolean);
    var list = sec.layout === "list";
    return h("section", { className: "psec", key: i },
      heading(titleOf(sec), list ? items.length : undefined),
      list
        ? h("ol", { className: "pubs" }, items.map(function (it, j) { return it.type === "publication" ? publication(it, j) : null; }))
        : h("div", { className: "pcards" + (sec.columns === 3 || sec.compact ? " pcards--3" : "") }, items.map(function (it, j) { return it.type === "card" ? card(it, j) : null; }))
    );
  }

  function fact(label, value, k) {
    return h("div", { key: k }, h("dt", null, label), h("dd", null, value));
  }

  var ScholarProof = createClass({
    render: function () {
      var entry = this.props.entry;
      var d = entry.get("data").toJS();
      var photo = d.photo ? this.props.getAsset(d.photo) : null;
      var photoUrl = photo ? photo.toString() : "";
      var appts = appointments(d);
      var ids = (d.identifiers || []).filter(function (id) { return id && id.label; });
      var secs = (d.sections || []).filter(function (s) { return s && (s.items || []).filter(Boolean).length; });
      var fields = (d.keywords || []).filter(function (k) { return k && !/editor/i.test(k); });
      var tabs = [{ t: "Biography" }].concat(secs.map(function (s) {
        return { t: titleOf(s), n: s.layout === "list" ? s.items.length : undefined };
      }));

      return h("div", { className: "proof" },
        h("div", { className: "slip" },
          h("span", { className: "slip-tag" }, "校样"),
          h("span", { className: "slip-url" }, "/board/" + (slugOf(entry, d.name) || "…")),
          h("span", { className: "slip-note" }, "发布后约 1–2 分钟上线")
        ),
        h("div", { className: "page" },
          h("header", { className: "phead" },
            h("div", { className: "portrait" + (photoUrl ? "" : " empty"), style: photoUrl ? { backgroundImage: 'url("' + photoUrl + '")' } : null }),
            h("div", { className: "phead__text" },
              h("h1", null, d.name || "姓名", d.nativeName ? h("span", { lang: "zh" }, d.nativeName) : null),
              h("p", { className: "phead__role" }, appts.length
                ? appts.map(function (a) { return h("span", { key: a.journal }, h("b", null, a.role), ", ", h("i", null, a.journal)); })
                : h("span", null, h("b", null, d.role || "职位"))),
              h("p", { className: "phead__aff" }, d.headline || d.affiliation || "单位"),
              fields.length ? h("ul", { className: "tags" }, fields.map(function (k, i) { return h("li", { key: i }, k); })) : null,
              d.email || ids.length
                ? h("div", { className: "phead__ids" },
                    d.email ? h("span", { className: "btn btn--primary" }, "Email") : null,
                    ids.map(function (id, i) {
                      return h("span", { className: "btn", key: i }, id.label === "ORCID" ? h("span", { className: "orcid" }, "iD") : null, idShort(id.label));
                    }))
                : null
            )
          ),
          tabs.length > 1
            ? h("ul", { className: "ptabs" }, tabs.map(function (t, i) { return h("li", { key: i }, t.t, t.n !== undefined ? h("span", null, t.n) : null); }))
            : null,
          h("div", { className: "pbody" },
            h("div", { className: "pmain" },
              h("section", { className: "psec" },
                heading("Biography"),
                d.body ? h("div", { className: "prose" }, this.props.widgetFor("body")) : h("p", { className: "none" }, "还没有个人简介")
              ),
              secs.map(section)
            ),
            h("aside", { className: "pside" },
              h("div", { className: "box" },
                h("h2", null, "Details"),
                h("dl", null,
                  fact("Affiliation", d.affiliation || "单位", "a"),
                  d.email ? fact("Email", h("a", { href: "mailto:" + d.email }, d.email), "e") : null,
                  ids.map(function (id, i) { return fact(idShort(id.label), h("a", { href: id.href }, id.value), "id" + i); })
                )
              ),
              appts.length
                ? h("div", { className: "box" },
                    h("h2", null, appts.length === 1 ? "Journal" : "Journals"),
                    h("ul", { className: "jroles" }, appts.map(function (a) {
                      return h("li", { key: a.journal }, h("i", null, a.journal), h("span", null, a.role));
                    })))
                : null
            )
          )
        )
      );
    },
  });

  CMS.registerPreviewStyle("/admin/preview.css");
  CMS.registerPreviewTemplate("scholars", ScholarProof);
})();
