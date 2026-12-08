(function () {
  try {
    var proto = window.Element && Element.prototype;
    if (!proto || !proto.replaceChildren || proto.__flatRC) return;
    var orig = proto.replaceChildren;
    proto.replaceChildren = function () {
      var out = [];
      for (var i = 0; i < arguments.length; i++) {
        var a = arguments[i];
        if (a === null || a === undefined || a === false) continue;
        if (Array.isArray(a)) {
          for (var j = 0; j < a.length; j++) {
            var item = a[j];
            if (item !== null && item !== undefined && item !== false) out.push(item);
          }
        } else {
          out.push(a);
        }
      }
      return orig.apply(this, out);
    };
    proto.__flatRC = true;
  } catch (e) {}
})();
