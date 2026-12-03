export interface ViaCepAddress {
  cep: string;
  street: string;
  neighborhood: string;
  city: string;
  state: string;
}

/** Formats raw digits into Brazil's `00000-000` CEP pattern as the user types. */
export function formatCep(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export function cepDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function isCompleteCep(value: string): boolean {
  return cepDigits(value).length === 8;
}

/** Siglas das UFs (ordem alfabética) - pro seletor do "Não sei meu CEP" */
export const UFS = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB",
  "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
] as const;

/** fetch com tempo limite - no 4G fraco ninguém fica esperando pra sempre */
async function fetchJson(url: string, ms = 4500): Promise<unknown | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const response = await fetch(url, { signal: ctrl.signal });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

type ViaCepRaw = { cep?: string; logradouro?: string; bairro?: string; localidade?: string; uf?: string; complemento?: string; erro?: boolean | string };

function fromViaCep(data: ViaCepRaw): ViaCepAddress {
  return {
    cep: formatCep(data.cep ?? ""),
    street: data.logradouro ?? "",
    neighborhood: data.bairro ?? "",
    city: data.localidade ?? "",
    state: data.uf ?? "",
  };
}

/**
 * CEP -> rua/bairro/cidade/UF. Tenta a ViaCEP (https://viacep.com.br) e, se
 * ela não responder ou não achar, a BrasilAPI (https://brasilapi.com.br) -
 * as duas gratuitas, sem chave e com CORS liberado (chamadas direto do
 * navegador do cliente, sem passar pela VPS). `null` = não achou em nenhuma:
 * o formulário segue editável pra pessoa digitar.
 */
export async function lookupAddressByCep(cep: string): Promise<ViaCepAddress | null> {
  const digits = cepDigits(cep);
  if (digits.length !== 8) return null;

  const via = (await fetchJson(`https://viacep.com.br/ws/${digits}/json/`)) as ViaCepRaw | null;
  if (via && !via.erro && via.localidade) return { ...fromViaCep(via), cep: formatCep(digits) };

  const brasil = (await fetchJson(`https://brasilapi.com.br/api/cep/v1/${digits}`)) as {
    street?: string;
    neighborhood?: string;
    city?: string;
    state?: string;
  } | null;
  if (brasil && brasil.city) {
    return {
      cep: formatCep(digits),
      street: brasil.street ?? "",
      neighborhood: brasil.neighborhood ?? "",
      city: brasil.city ?? "",
      state: brasil.state ?? "",
    };
  }
  return null;
}

/**
 * "Não sei meu CEP": busca pelo endereço (UF + cidade + parte do nome da rua,
 * mínimo 3 letras em cada) na ViaCEP. Devolve até 50 resultados - a rua pode
 * ter vários CEPs (lado par/ímpar, faixas de número), por isso o
 * `complement` vem junto (ex.: "de 1001 a 1999 - lado ímpar").
 */
export async function searchCepByAddress(
  state: string,
  city: string,
  street: string,
): Promise<(ViaCepAddress & { range: string })[] | null> {
  const uf = state.trim().toUpperCase();
  const c = city.trim();
  const st = street.trim();
  if (uf.length !== 2 || c.length < 3 || st.length < 3) return [];
  const data = await fetchJson(
    `https://viacep.com.br/ws/${encodeURIComponent(uf)}/${encodeURIComponent(c)}/${encodeURIComponent(st)}/json/`,
    6000,
  );
  if (data === null) return null; // fora do ar / sem internet
  if (!Array.isArray(data)) return [];
  return (data as ViaCepRaw[]).map((d) => ({ ...fromViaCep(d), range: d.complemento ?? "" }));
}
