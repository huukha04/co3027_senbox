import axios from "axios"

// Public Vietnamese administrative units (2025 two-level model: province → ward).
const LOCATIONS_API = "https://provinces.open-api.vn/api/v2"

export type VnProvince = { code: number; name: string }
export type VnWard = { code: number; name: string }

/** SenBox currently delivers only within Ho Chi Minh City. */
export const SUPPORTED_PROVINCE: VnProvince = { code: 79, name: "Thành phố Hồ Chí Minh" }

let provincesRequest: Promise<VnProvince[]> | null = null
const wardRequests = new Map<number, Promise<VnWard[]>>()

function isUnit(value: unknown): value is VnProvince {
  return typeof value === "object"
    && value !== null
    && "code" in value
    && typeof value.code === "number"
    && "name" in value
    && typeof value.name === "string"
}

export function listProvinces(): Promise<VnProvince[]> {
  provincesRequest ??= axios.get<unknown>(`${LOCATIONS_API}/p/`).then(({ data }) => {
    if (!Array.isArray(data)) throw new TypeError("Invalid province list response.")
    return data.filter(isUnit).map(({ code, name }) => ({ code, name }))
  })
  provincesRequest.catch(() => { provincesRequest = null })
  return provincesRequest
}

export function listWards(provinceCode: number): Promise<VnWard[]> {
  let request = wardRequests.get(provinceCode)
  if (!request) {
    request = axios.get<unknown>(`${LOCATIONS_API}/p/${provinceCode}`, { params: { depth: 2 } }).then(({ data }) => {
      const wards = typeof data === "object" && data !== null && "wards" in data ? data.wards : null
      if (!Array.isArray(wards)) throw new TypeError("Invalid ward list response.")
      return wards
        .filter(isUnit)
        .map(({ code, name }) => ({ code, name }))
        .sort((a, b) => a.name.localeCompare(b.name, "vi"))
    })
    request.catch(() => wardRequests.delete(provinceCode))
    wardRequests.set(provinceCode, request)
  }
  return request
}

/** Join street, ward, and province into the single address line the backend stores. */
export function composeAddress(street: string, ward: string, province = SUPPORTED_PROVINCE.name): string {
  return [street.trim(), ward, province].filter(Boolean).join(", ")
}

/** Split a stored address back into its parts when it follows composeAddress's format. */
export function parseAddress(address: string, wards: readonly VnWard[]): { street: string; ward: string } {
  const parts = address.split(",").map((part) => part.trim()).filter(Boolean)
  if (parts.length >= 2 && parts[parts.length - 1] === SUPPORTED_PROVINCE.name) parts.pop()
  const last = parts[parts.length - 1]
  if (last && wards.some((ward) => ward.name === last)) {
    return { street: parts.slice(0, -1).join(", "), ward: last }
  }
  return { street: parts.join(", "), ward: "" }
}

/** Mirrors the backend delivery-area rule (app/shared/delivery_area.py). */
export function isSupportedDeliveryAddress(address: string): boolean {
  const normalized = address
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
  return ["ho chi minh", "hochiminh", "tphcm", "tp hcm", "hcmc"].some((marker) => normalized.includes(marker))
}
