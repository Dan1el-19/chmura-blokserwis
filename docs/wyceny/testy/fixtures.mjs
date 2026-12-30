const products = [
  ['Monitor 24” Przykład', 'Podgląd obrazu z kamer', 450],
  ['Kamera IP MODEL-A-000001', '4 MPX · obiektyw 4,0 mm', 650],
  ['Puszka montażowa MODEL-B-02', 'Mocowanie kamery', 50],
  ['Szafa RACK PRZYKŁAD 19” 9U', '500 × 400 mm', 600],
  ['Robocizna i konfiguracja', 'Montaż oraz uruchomienie systemu', 700],
];
export const scopes = [
  ['System monitoringu', 'Monitor Przykład i kamera IP służą do podglądu obrazu z systemu monitoringu. Kamera ma rozdzielczość 4 MPX i obiektyw 4,0 mm.'],
  ['Montaż i infrastruktura', 'Wycena obejmuje puszkę montażową do kamery oraz szafę RACK 19” 9U o wymiarach 500 × 400 mm.'],
  ['Uruchomienie', 'Zakres obejmuje robociznę związaną z montażem oraz konfigurację systemu.'],
];
export function data(count, options = {}) {
  return {
    title: options.title ?? 'Monitoring Przykładowa 12',
    items: Array.from({ length: count }, (_, i) => {
      const [name, desc, price] = products[i % products.length];
      return { name: options.long ? `${name} - dostawa i montaż w budynku administracyjnym przy ul. Przykładowej 12, klatka A, kondygnacja druga` : name,
        desc, price: options.large ? 9876543.20 : price, qty: options.large ? 1234.5 : 1 };
    }),
    scopes: options.scope ?? scopes,
  };
}
