// Utility to convert numbers to Spanish word representation for legal documents (PAGARÉ)
export function numberToLetters(num: number): string {
  const rounded = Math.round(num);
  if (rounded === 0) return 'cero pesos';

  const unidades = ['', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];
  const decenas = ['diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve'];
  const decenasDec = ['', 'diez', 'veinte', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
  const centenares = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

  function getUnidades(n: number): string {
    return unidades[n];
  }

  function getDecenas(n: number): string {
    if (n < 10) return getUnidades(n);
    if (n >= 10 && n < 20) return decenas[n - 10];
    const u = n % 10;
    const d = Math.floor(n / 10);
    if (u === 0) return decenasDec[d];
    if (d === 2) return `veinti${unidades[u] === 'un' ? 'ún' : unidades[u]}`;
    return `${decenasDec[d]} y ${unidades[u]}`;
  }

  function getCentenas(n: number): string {
    if (n === 100) return 'cien';
    const d = n % 100;
    const c = Math.floor(n / 100);
    if (d === 0) return centenares[c];
    return `${centenares[c]} ${getDecenas(d)}`;
  }

  function convertSection(n: number): string {
    if (n < 100) return getDecenas(n);
    return getCentenas(n);
  }

  let result = '';
  let temp = rounded;

  const millones = Math.floor(temp / 1000000);
  temp = temp % 1000000;

  const miles = Math.floor(temp / 1000);
  temp = temp % 1000;

  const unidadesSueltas = temp;

  if (millones > 0) {
    if (millones === 1) {
      result += 'un millón ';
    } else {
      result += `${convertSection(millones)} millones `;
    }
  }

  if (miles > 0) {
    if (miles === 1) {
      result += 'mil ';
    } else {
      result += `${convertSection(miles)} mil `;
    }
  }

  if (unidadesSueltas > 0) {
    result += `${convertSection(unidadesSueltas)} `;
  }

  result = result.trim() + ' pesos';
  return result.charAt(0).toUpperCase() + result.slice(1);
}
