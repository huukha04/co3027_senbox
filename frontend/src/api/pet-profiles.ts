import axiosInstance from "@/api/axiosInstance"
import type { Product } from "@/api/products"

export type PetProfile = {
  id: string
  customer_id?: string
  name: string
  species: "DOG" | "CAT"
  breed: string
  age_months: number
  weight_kg: number
  coat_type: "SHORT" | "MEDIUM" | "LONG" | "DOUBLE_COAT" | "CURLY" | "HAIRLESS"
  allergy_tags: string[]
  health_notes: string
  is_neutered: boolean
  created_at?: string
}

export type PetProfilePayload = Omit<PetProfile, "id" | "customer_id" | "created_at">

export type BoxRecommendationSlotKey =
  | "DRY_FOOD"
  | "WET_FOOD_PATE"
  | "LITTER_HYGIENE"
  | "TOY_TREAT"

export type BoxRecommendationSlot = {
  key: BoxRecommendationSlotKey
  required: boolean
  quantity_per_cycle: number
  recommended_product: Product | null
  alternatives: Product[]
}

export type BoxRecommendationResponse = {
  products: Product[]
  slots: BoxRecommendationSlot[]
  monthly_cycle_days: number
  excluded_product_count: number
  out_of_stock_count: number
}

export async function getCustomerPets(): Promise<PetProfile[]> {
  const { data } = await axiosInstance.get<PetProfile[]>("/customer/pets")
  return data
}

export async function getCustomerPet(petId: string): Promise<PetProfile> {
  const { data } = await axiosInstance.get<PetProfile>(`/customer/pets/${encodeURIComponent(petId)}`)
  return data
}

export async function saveCustomerPet(
  payload: PetProfilePayload,
  petId?: string,
): Promise<PetProfile> {
  const { data } = petId
    ? await axiosInstance.patch<PetProfile>(`/customer/pets/${encodeURIComponent(petId)}`, payload)
    : await axiosInstance.post<PetProfile>("/customer/pets", payload)
  return data
}

export async function getBoxRecommendations(
  pet: Pick<PetProfile, "species" | "allergy_tags" | "age_months" | "weight_kg" | "coat_type">,
): Promise<BoxRecommendationResponse> {
  const { data } = await axiosInstance.post<BoxRecommendationResponse>(
    "/recommendations/box",
    {
      species: pet.species,
      allergy_tags: pet.allergy_tags,
      age_months: pet.age_months,
      weight_kg: pet.weight_kg,
      coat_type: pet.coat_type,
    },
  )
  return data
}

export async function mergeGuestPetDraft(): Promise<PetProfile | null> {
  const stored = localStorage.getItem("senbox_guest_pet_draft")
  if (!stored) return null

  const parsed: unknown = JSON.parse(stored)
  if (
    typeof parsed !== "object"
    || parsed === null
    || !("profile" in parsed)
    || typeof parsed.profile !== "object"
    || parsed.profile === null
    || !("id" in parsed)
    || typeof parsed.id !== "string"
  ) {
    throw new Error("Saved pet draft is invalid")
  }
  const draft = parsed as {
    id: string
    profile: PetProfilePayload
    customerPetId?: string
  }
  const pet = draft.customerPetId
    ? await getCustomerPet(draft.customerPetId)
    : await saveCustomerPet(draft.profile)

  localStorage.setItem(
    "senbox_guest_pet_draft",
    JSON.stringify({ ...draft, customerPetId: pet.id }),
  )
  return pet
}
