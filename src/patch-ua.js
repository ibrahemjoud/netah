(() => {
  const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0";
  const def = (k, v) => { try { Object.defineProperty(Navigator.prototype, k, { get: () => v, configurable: true }); } catch (_) {} };
  def("userAgent", UA);
  def("appVersion", "5.0 (Windows)");
  def("platform", "Win32");
  def("oscpu", "Windows NT 10.0; Win64; x64");
})();
