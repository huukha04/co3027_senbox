import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { Check, Minus, PawPrint, Plus } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import {
  getBoxRecommendations,
  getCustomerPet,
  getCustomerPets,
  type BoxRecommendationSlot,
  type PetProfile,
} from "@/api/pet-profiles"
import { mergeGuestPetDraft } from "@/api/pet-profiles"
import {
  listBoxGroups,
  type BoxGroup,
  type BoxGroupCategory,
} from "@/api/box-groups"
import {
  createCheckout,
  getOrderErrorMessage,
  getSavedPaymentIdFromError,
} from "@/api/orders"
import { formatVnd, listProducts, type Product } from "@/api/products"
import {
  DeliveryAddressFields,
  type DeliveryAddressValue,
} from "@/components/common/delivery-address-fields"
import { useCustomerAuth } from "@/components/common/customer-auth-context"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { useSeo } from "@/components/common/seo"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

const translations: PageTranslations = {
  en: {
    "Monthly Pet Box": "Monthly Pet Box",
    "Build a monthly care box for your dog or cat: food, litter, treats, and toys matched to your pet's profile and allergies.": "Build a monthly care box for your dog or cat: food, litter, treats, and toys matched to your pet's profile and allergies.",
    "Home / Pet Box / Build your box": "Home / Pet Box / Build your box",
    "Build a box for {name}": "Build a box for {name}",
    "Products are filtered by species and saved allergy tags.": "Products are filtered by species and saved allergy tags.",
    "Loading recommendations...": "Loading recommendations...",
    "Could not load recommendations.": "Could not load recommendations.",
    "No safe products are currently in stock.": "No safe products are currently in stock.",
    "Try again": "Try again",
    "Edit pet profile": "Edit pet profile",
    "Pet profile": "Pet profile",
    "Choose a pet": "Choose a pet",
    Dog: "Dog",
    Cat: "Cat",
    "Breed not set": "Breed not set",
    "Manage profiles": "Manage profiles",
    "Add a pet profile to get personalized box recommendations.": "Add a pet profile to get personalized box recommendations.",
    "Add pet profile": "Add pet profile",
    "Monthly essentials": "Monthly essentials",
    "Box group": "Box group",
    "Choose your box group": "Choose your box group",
    "Create your own box": "Create your own box",
    "Choose categories and products to match your pet's preferences.": "Choose categories and products to match your pet's preferences.",
    "One pack per category in each cycle": "One pack per category in each cycle",
    "Dry food": "Dry food",
    "Wet food / pate": "Wet food / pate",
    "Litter & hygiene": "Litter & hygiene",
    "Toys & treats": "Toys & treats",
    Required: "Essential",
    "Out of stock": "Out of stock",
    "Choose a product": "Choose a product",
    "In stock: {quantity}": "In stock: {quantity}",
    "Include in box": "Include in box",
    "Some essential items are currently out of stock.": "Some essential items are currently out of stock.",
    "Out-of-stock products in catalog: {count}": "Out-of-stock products in catalog: {count}",
    "No product available for this category yet.": "No product available for this category yet.",
    "Each essential category must have an in-stock product to check out.": "Each essential category must have an in-stock product to check out.",
    "Enable this category to add one pack to the box.": "Enable this category to add one pack to the box.",
    "Excluded products: {count}": "Excluded products: {count}",
    "Select products for this box": "Select products for this box",
    "No products selected.": "No products selected.",
    "Delivery frequency": "Delivery frequency",
    "Every 30 days": "Every 30 days",
    "One cycle equals 30 days.": "One cycle equals 30 days.",
    "Prepaid cycles": "Prepaid cycles",
    "1 cycle": "1 cycle",
    "3 cycles": "3 cycles",
    "6 cycles": "6 cycles",
    "12 cycles": "12 cycles",
    "Box summary": "Box summary",
    "Selected products": "Selected products",
    "Price per box": "Price per box",
    "Package total (paid upfront)": "Package total (paid upfront)",
    "Continue to checkout": "Pay for box",
    "Sign in to subscribe": "Sign in to subscribe",
    "Recipient name": "Recipient name",
    "Phone number": "Phone number",
    "Shipping address": "Shipping address",
    "Could not load delivery addresses.": "Could not load delivery addresses.",
    "Could not start payment. Please try again.": "Could not start payment. Please try again.",
    "Preparing payment...": "Preparing payment...",
    "Select at least one in-stock product.": "Select at least one in-stock product.",
    "After the prepaid package, renew manually.": "After the prepaid package, renew manually.",
    "Allergy-safe": "Allergy-safe",
    "Add other products": "Add other products",
    "Choose additional items beyond this preset box composition.": "Choose additional items beyond this preset box composition.",
    "No other suitable products are available.": "No other suitable products are available.",
    "Add product to each cycle": "Add product to each cycle",
    "Could not load additional products.": "Could not load additional products.",
    "Search products to add": "Search products to add",
    "Suggested products": "Suggested products",
    "Search results": "Search results",
    "No products match your search.": "No products match your search.",
    "Additional product options": "Additional product options",
    "Scroll inside this list to see more products.": "Scroll inside this list to see more products.",
    "Quantity per cycle": "Quantity per cycle",
    "Decrease quantity for {productName}": "Decrease quantity for {productName}",
    "Increase quantity for {productName}": "Increase quantity for {productName}",
  },
  vi: {
    "Monthly Pet Box": "Hộp thú cưng định kỳ",
    "Build a monthly care box for your dog or cat: food, litter, treats, and toys matched to your pet's profile and allergies.": "Tạo hộp chăm sóc hằng tháng cho chó mèo: thức ăn, cát vệ sinh, bánh thưởng và đồ chơi phù hợp hồ sơ và dị ứng của bé.",
    "Home / Pet Box / Build your box": "Trang chủ / Hộp thú cưng / Tạo hộp",
    "Build a box for {name}": "Tạo hộp cho {name}",
    "Products are filtered by species and saved allergy tags.": "Sản phẩm được lọc theo loài và thông tin dị ứng đã lưu.",
    "Loading recommendations...": "Đang tải gợi ý...",
    "Could not load recommendations.": "Không thể tải gợi ý.",
    "No safe products are currently in stock.": "Hiện không có sản phẩm phù hợp còn hàng.",
    "Try again": "Thử lại",
    "Edit pet profile": "Chỉnh sửa hồ sơ",
    "Pet profile": "Hồ sơ thú cưng",
    "Choose a pet": "Chọn thú cưng",
    Dog: "Chó",
    Cat: "Mèo",
    "Breed not set": "Chưa cập nhật giống",
    "Manage profiles": "Quản lý hồ sơ",
    "Add a pet profile to get personalized box recommendations.": "Thêm hồ sơ thú cưng để nhận gợi ý hộp phù hợp.",
    "Add pet profile": "Thêm hồ sơ thú cưng",
    "Monthly essentials": "Nhu yếu phẩm trong tháng",
    "Box group": "Nhóm Box",
    "Choose your box group": "Chọn phong cách hộp",
    "Create your own box": "Tùy chỉnh theo sở thích",
    "Choose categories and products to match your pet's preferences.": "Tự chọn danh mục và sản phẩm phù hợp với sở thích của thú cưng.",
    "One pack per category in each cycle": "Mỗi nhóm một sản phẩm cho mỗi chu kỳ",
    "Dry food": "Hạt khô",
    "Wet food / pate": "Pate / thức ăn ướt",
    "Litter & hygiene": "Cát vệ sinh & chăm sóc",
    "Toys & treats": "Đồ chơi & bánh thưởng",
    Required: "Thiết yếu",
    "Out of stock": "Tạm hết hàng",
    "Choose a product": "Chọn sản phẩm",
    "In stock: {quantity}": "Còn hàng: {quantity}",
    "Include in box": "Thêm vào hộp",
    "Some essential items are currently out of stock.": "Một số sản phẩm thiết yếu hiện đang hết hàng.",
    "Out-of-stock products in catalog: {count}": "Sản phẩm hết hàng trong danh mục: {count}",
    "No product available for this category yet.": "Chưa có sản phẩm phù hợp trong nhóm này.",
    "Each essential category must have an in-stock product to check out.": "Mỗi nhóm thiết yếu cần có sản phẩm còn hàng mới có thể thanh toán.",
    "Enable this category to add one pack to the box.": "Bật nhóm này để thêm một sản phẩm vào hộp.",
    "Excluded products: {count}": "Sản phẩm đã loại trừ: {count}",
    "Select products for this box": "Chọn sản phẩm cho hộp",
    "No products selected.": "Chưa chọn sản phẩm.",
    "Delivery frequency": "Chu kỳ giao hàng",
    "Every 30 days": "Mỗi 30 ngày",
    "One cycle equals 30 days.": "1 chu kỳ = 30 ngày.",
    "Prepaid cycles": "Số chu kỳ trả trước",
    "1 cycle": "1 chu kỳ",
    "3 cycles": "3 chu kỳ",
    "6 cycles": "6 chu kỳ",
    "12 cycles": "12 chu kỳ",
    "Box summary": "Tóm tắt hộp",
    "Selected products": "Sản phẩm đã chọn",
    "Price per box": "Giá mỗi hộp",
    "Package total (paid upfront)": "Tổng gói (thanh toán trước)",
    "Continue to checkout": "Thanh toán hộp",
    "Sign in to subscribe": "Đăng nhập để đăng ký hộp",
    "Recipient name": "Tên người nhận",
    "Phone number": "Số điện thoại",
    "Shipping address": "Địa chỉ giao hàng",
    "Could not load delivery addresses.": "Không thể tải địa chỉ giao hàng.",
    "Could not start payment. Please try again.": "Không thể khởi tạo thanh toán. Vui lòng thử lại.",
    "Preparing payment...": "Đang chuẩn bị thanh toán...",
    "Select at least one in-stock product.": "Chọn ít nhất một sản phẩm còn hàng.",
    "After the prepaid package, renew manually.": "Hết gói trả trước, bạn chủ động gia hạn thủ công.",
    "Allergy-safe": "Đã lọc dị ứng",
    "Add other products": "Thêm sản phẩm khác",
    "Choose additional items beyond this preset box composition.": "Chọn thêm sản phẩm ngoài cấu hình hộp có sẵn; sản phẩm sẽ được giao trong mỗi chu kỳ.",
    "No other suitable products are available.": "Không có sản phẩm phù hợp nào khác để thêm.",
    "Add product to each cycle": "Thêm sản phẩm vào mỗi chu kỳ",
    "Could not load additional products.": "Không thể tải danh sách sản phẩm bổ sung.",
    "Search products to add": "Tìm sản phẩm để thêm",
    "Suggested products": "Gợi ý sản phẩm",
    "Search results": "Kết quả tìm kiếm",
    "No products match your search.": "Không tìm thấy sản phẩm phù hợp.",
    "Additional product options": "Danh sách sản phẩm bổ sung",
    "Scroll inside this list to see more products.": "Cuộn trong danh sách này để xem thêm sản phẩm.",
    "Quantity per cycle": "Số lượng mỗi chu kỳ",
    "Decrease quantity for {productName}": "Giảm số lượng {productName}",
    "Increase quantity for {productName}": "Tăng số lượng {productName}",
  },
}

type GuestPetDraft = {
  id: string
  profile: Omit<PetProfile, "id" | "created_at" | "customer_id">
  customerPetId?: string
}

type BoxBuilderSlot = {
  key: string
  name_en: string
  name_vi: string
  required: boolean
  quantity_per_cycle: number
  recommended_product: Product | null
  alternatives: Product[]
}

const CUSTOM_GROUP_ID = "__personalized_box__"

function getGroupIcon(group: BoxGroup): string {
  if (group.id === CUSTOM_GROUP_ID) return "✨"
  const slotKeys = new Set(group.categories.flatMap((category) => category.category.slot_keys))
  if (slotKeys.size === 1 && slotKeys.has("TOY_TREAT")) return "🧸"
  if (
    !slotKeys.has("TOY_TREAT")
    && slotKeys.has("LITTER_HYGIENE")
    && slotKeys.has("DRY_FOOD")
  ) return "🐈"
  if (slotKeys.has("DRY_FOOD") || slotKeys.has("WET_FOOD_PATE")) return "🥣"
  return "🐾"
}

function getBoxBuilderSlots(
  group: BoxGroup,
  recommendationSlots: BoxRecommendationSlot[],
): BoxBuilderSlot[] {
  return group.categories.map((category) => {
    const candidateMap = new Map<string, Product>()
    for (const key of category.category.slot_keys) {
      const sourceSlot = recommendationSlots.find((slot) => slot.key === key)
      if (!sourceSlot) continue
      for (const product of [sourceSlot.recommended_product, ...sourceSlot.alternatives]) {
        if (product && !candidateMap.has(product.id)) candidateMap.set(product.id, product)
      }
    }
    const candidates = [...candidateMap.values()].sort(
      (left, right) => Number(right.stock_quantity > 0) - Number(left.stock_quantity > 0),
    )
    return {
      key: category.id,
      name_en: category.category.name_en,
      name_vi: category.category.name_vi,
      required: category.required,
      quantity_per_cycle: 1,
      recommended_product: candidates[0] ?? null,
      alternatives: candidates.slice(1),
    }
  })
}

function getGuestPetDraft(): GuestPetDraft | null {
  try {
    const raw = localStorage.getItem("senbox_guest_pet_draft")
    if (!raw) return null
    const data: unknown = JSON.parse(raw)
    if (typeof data !== "object" || data === null || !("id" in data) || !("profile" in data)) return null
    return data as GuestPetDraft
  } catch (error: unknown) {
    console.error("Could not read the saved pet draft.", error)
    return null
  }
}

export default function RecommendationResultPage() {
  const { user, isSessionLoading } = useCustomerAuth()
  const { language } = useLanguage()
  const t = useTranslations(translations)
  useSeo({
    title: t("Monthly Pet Box"),
    description: t("Build a monthly care box for your dog or cat: food, litter, treats, and toys matched to your pet's profile and allergies."),
    path: "/pet-box",
  })
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const petId = params.get("petId") ?? ""
  const draftId = params.get("draftId") ?? ""
  const [pet, setPet] = useState<PetProfile | null>(null)
  const [savedPets, setSavedPets] = useState<PetProfile[]>([])
  const [boxGroups, setBoxGroups] = useState<BoxGroup[]>([])
  const [selectedGroupId, setSelectedGroupId] = useState("")
  const selectedGroupIdRef = useRef("")
  const [slots, setSlots] = useState<BoxRecommendationSlot[]>([])
  const [excludedCount, setExcludedCount] = useState(0)
  const [outOfStockCount, setOutOfStockCount] = useState(0)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [selectedExtraQuantities, setSelectedExtraQuantities] = useState<Record<string, number>>({})
  const [recommendationProducts, setRecommendationProducts] = useState<Product[]>([])
  const [extraProductsError, setExtraProductsError] = useState(false)
  const [extraProductSearch, setExtraProductSearch] = useState("")
  const [cyclesCount, setCyclesCount] = useState<1 | 3 | 6 | 12>(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [cartError, setCartError] = useState("")
  const [needsPetProfile, setNeedsPetProfile] = useState(false)
  const [deliveryDetails, setDeliveryDetails] = useState<DeliveryAddressValue>({
    recipient_name: "",
    recipient_phone: "",
    shipping_address: "",
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const loadRecommendations = useCallback(async () => {
    if (isSessionLoading) return
    setLoading(true)
    setError("")
    setNeedsPetProfile(false)
    try {
      let profile: PetProfile | null = null
      let availablePets: PetProfile[] = []
      if (user) {
        availablePets = await getCustomerPets()
        profile = petId
          ? await getCustomerPet(petId)
          : availablePets[0] ?? await mergeGuestPetDraft()
        if (profile && !availablePets.some((savedPet) => savedPet.id === profile?.id)) {
          availablePets = [...availablePets, profile]
        }
        setSavedPets(availablePets)
      } else {
        const draft = getGuestPetDraft()
        if (!profile && draft && (!draftId || draft.id === draftId)) {
          profile = { ...draft.profile, id: draft.customerPetId ?? draft.id }
        }
      }
      if (!profile) {
        setNeedsPetProfile(true)
        return
      }
      setPet(profile)
      const [availableGroups, result] = await Promise.all([
        listBoxGroups(profile.species),
        getBoxRecommendations(profile),
      ])
      if (availableGroups.length === 0) throw new Error("No active box groups are configured")
      const selectedGroup = availableGroups.find(
        (group) => group.id === selectedGroupIdRef.current,
      ) ?? availableGroups[0]
      selectedGroupIdRef.current = selectedGroup.id
      setBoxGroups(availableGroups)
      setSelectedGroupId(selectedGroup.id)
      setSlots(result.slots)
      setExcludedCount(result.excluded_product_count)
      setOutOfStockCount(result.out_of_stock_count)
      setSelectedExtraQuantities({})
      setSelectedIds(getBoxBuilderSlots(selectedGroup, result.slots).flatMap((slot) =>
        slot.recommended_product ? [slot.recommended_product.id] : [],
      ))
      try {
        const catalogProducts = await listProducts({
          species: profile.species,
          in_stock: true,
          limit: 100,
        })
        const allergyTags = new Set(
          profile.allergy_tags
            .filter((tag) => tag.toUpperCase() !== "NONE")
            .map((tag) => tag.toUpperCase()),
        )
        const safeProducts = result.products.filter((product) =>
          product.stock_quantity > 0
          && (product.species === "ALL" || product.species === profile.species)
          && !product.allergen_tags.some((tag) => allergyTags.has(tag.toUpperCase())),
        )
        const productById = new Map(safeProducts.map((product) => [product.id, product]))
        for (const product of catalogProducts) {
          if (
            (product.species === "ALL" || product.species === profile.species)
            && !product.allergen_tags.some((tag) => allergyTags.has(tag.toUpperCase()))
          ) {
            productById.set(product.id, product)
          }
        }
        setRecommendationProducts([...productById.values()])
        setExtraProductsError(false)
      } catch (cause: unknown) {
        console.error("Could not load additional box products.", cause)
        setRecommendationProducts(result.products.filter((product) => product.stock_quantity > 0))
        setExtraProductsError(true)
      }
    } catch (cause: unknown) {
      console.error("Could not load pet box recommendations.", cause)
      setError("Could not load recommendations.")
    } finally {
      setLoading(false)
    }
  }, [isSessionLoading, user, petId, draftId])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadRecommendations()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadRecommendations])

  const selectedGroup = boxGroups.find((group) => group.id === selectedGroupId)
  const customGroup = useMemo(() => {
    if (!pet || boxGroups.length === 0) return null
    const categories = new Map<string, BoxGroupCategory>()
    for (const group of boxGroups) {
      for (const category of group.categories) {
        if (!categories.has(category.category_id)) {
          categories.set(category.category_id, category)
        }
      }
    }
    return {
      id: CUSTOM_GROUP_ID,
      name_en: "",
      name_vi: "",
      description_en: "",
      description_vi: "",
      species: pet.species,
      is_active: true,
      display_order: boxGroups.length,
      categories: [...categories.values()].map((category, index) => ({
        ...category,
        id: `${CUSTOM_GROUP_ID}-${category.category_id}`,
        required: false,
        display_order: index + 1,
      })),
      created_at: boxGroups[0].created_at,
    } satisfies BoxGroup
  }, [boxGroups, pet])
  const selectedBuilderGroup = selectedGroupId === CUSTOM_GROUP_ID
    ? customGroup
    : selectedGroup
  const boxSlots = useMemo(
    () => selectedBuilderGroup ? getBoxBuilderSlots(selectedBuilderGroup, slots) : [],
    [selectedBuilderGroup, slots],
  )

  const selectedProducts = useMemo(
    () => {
      const products: Product[] = []
      const seen = new Set<string>()
      for (const slot of boxSlots) {
      const candidates = [slot.recommended_product, ...slot.alternatives]
        .filter((product): product is Product => product !== null)
      const selected = candidates.find((product) => selectedIds.includes(product.id))
        if (selected && !seen.has(selected.id)) {
          products.push(selected)
          seen.add(selected.id)
        }
      }
      for (const product of recommendationProducts) {
        if ((selectedExtraQuantities[product.id] ?? 0) > 0 && !seen.has(product.id)) {
          products.push(product)
          seen.add(product.id)
        }
      }
      return products
    },
    [boxSlots, recommendationProducts, selectedExtraQuantities, selectedIds],
  )
  const configuredProductIds = new Set(
    boxSlots.flatMap((slot) =>
      [slot.recommended_product, ...slot.alternatives]
        .filter((product): product is Product => product !== null)
        .map((product) => product.id),
    ),
  )
  const extraProducts = recommendationProducts.filter(
    (product) => !configuredProductIds.has(product.id),
  )
  const normalizedExtraProductSearch = extraProductSearch.trim().toLocaleLowerCase()
  const matchingExtraProducts = extraProducts.filter((product) =>
    !(selectedExtraQuantities[product.id] > 0)
    && `${product.name} ${product.brand} ${product.category}`
      .toLocaleLowerCase()
      .includes(normalizedExtraProductSearch),
  )
  const visibleExtraProducts = [
    ...extraProducts.filter((product) => selectedExtraQuantities[product.id] > 0),
    ...matchingExtraProducts.slice(0, normalizedExtraProductSearch ? undefined : 6),
  ]
  const total = selectedProducts.reduce(
    (sum, product) => sum + product.price_vnd * (selectedExtraQuantities[product.id] ?? 1),
    0,
  )
  const selectedProductCount = selectedProducts.reduce(
    (sum, product) => sum + (selectedExtraQuantities[product.id] ?? 1),
    0,
  )
  const requiredSlotsAvailable = boxSlots
    .filter((slot) => slot.required)
    .every((slot) => {
      const candidates = [slot.recommended_product, ...slot.alternatives]
        .filter((product): product is Product => product !== null)
      const selected = candidates.find((product) => selectedIds.includes(product.id))
      return selected !== undefined && selected.stock_quantity > 0
    })
  const hasOutOfStockSelection = selectedProducts.some((product) => product.stock_quantity <= 0)

  if (!loading && needsPetProfile) {
    return (
      <div className="mx-auto max-w-3xl px-4 pb-12">
        <p className="text-xs text-muted-foreground">{t("Home / Pet Box / Build your box")}</p>
        <Card className="mt-5 border-dashed border-border p-8 text-center shadow-none">
          <p className="font-semibold">{t("Add a pet profile to get personalized box recommendations.")}</p>
          <Button
            render={<Link to={user ? "/account/pets" : "/pet-profile/create"} />}
            className="mt-4 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {t("Add pet profile")}
          </Button>
        </Card>
      </div>
    )
  }

  function chooseSlotProduct(slot: BoxBuilderSlot, productId: string) {
    const slotProductIds = [slot.recommended_product, ...slot.alternatives]
      .filter((product): product is Product => product !== null)
      .map((product) => product.id)
    setSelectedIds((current) => [
      ...current.filter((id) => !slotProductIds.includes(id) && id !== productId),
      productId,
    ])
  }

  function toggleSlot(slot: BoxBuilderSlot, include: boolean) {
    const slotProductIds = [slot.recommended_product, ...slot.alternatives]
      .filter((product): product is Product => product !== null)
      .map((product) => product.id)
    setSelectedIds((current) => {
      const next = current.filter((id) => !slotProductIds.includes(id))
      const defaultProduct = slot.recommended_product ?? slot.alternatives[0]
      return include && defaultProduct
        ? [...next.filter((id) => id !== defaultProduct.id), defaultProduct.id]
        : next
    })
  }

  async function checkout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!pet || selectedProducts.length === 0 || !requiredSlotsAvailable || hasOutOfStockSelection) {
      setCartError("Each essential category must have an in-stock product to check out.")
      return
    }
    if (!user) {
      const redirect = `/pet-profile/build-box?draftId=${encodeURIComponent(draftId || pet.id)}`
      navigate(`/login?redirect=${encodeURIComponent(redirect)}`)
      return
    }
    setCartError("")
    setIsSubmitting(true)
    try {
      const payment = await createCheckout({
        payment_method: "PAYOS",
        customer_email: user.email,
        items: selectedProducts.map((product) => ({
          product_id: product.id,
          quantity: selectedExtraQuantities[product.id] ?? 1,
          order_type: "SUBSCRIPTION",
        })),
        recipient_name: deliveryDetails.recipient_name.trim(),
        recipient_phone: deliveryDetails.recipient_phone.trim(),
        shipping_address: deliveryDetails.shipping_address.trim(),
        pet_id: pet.id,
        pet_name: pet.name,
        subscription_frequency_days: 30,
        subscription_cycles: cyclesCount,
      })
      navigate(`/payment/${encodeURIComponent(payment.id)}`)
    } catch (cause: unknown) {
      console.error("Could not start Pet Box payment.", cause)
      const savedPaymentId = getSavedPaymentIdFromError(cause)
      if (savedPaymentId) {
        navigate(`/payment/${encodeURIComponent(savedPaymentId)}`)
      } else {
        setCartError(getOrderErrorMessage(cause, t("Could not start payment. Please try again.")))
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  if (loading) return <p className="mx-auto max-w-7xl px-4 py-10">{t("Loading recommendations...")}</p>
  if (error || !pet) {
    return (
      <Card className="mx-auto max-w-2xl border-border p-8 text-center shadow-none">
        <p role="alert" className="text-sm text-destructive">{t(error || "Could not load recommendations.")}</p>
        <Button type="button" variant="link" onClick={() => void loadRecommendations()}>{t("Try again")}</Button>
      </Card>
    )
  }

  const editHref = user ? `/pet-profile/create?editPetId=${encodeURIComponent(pet.id)}` : "/pet-profile/create"
  const speciesLabel = pet.species === "DOG" ? t("Dog") : t("Cat")
  return (
    <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
      <p className="text-xs text-muted-foreground">{t("Home / Pet Box / Build your box")}</p>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{t("Build a box for {name}", { name: pet.name })}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{speciesLabel} · {pet.breed || t("Breed not set")} · {pet.weight_kg} kg · {t("Products are filtered by species and saved allergy tags.")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button render={<Link to={editHref} />} variant="outline">{t("Edit pet profile")}</Button>
          {user && <Button render={<Link to="/account/pets" />} variant="outline">{t("Manage profiles")}</Button>}
        </div>
      </div>

      <Card className="mt-5 grid grid-cols-1 items-center gap-4 border-border p-4 shadow-none sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary" aria-hidden="true">
            <PawPrint className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("Pet profile")}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <p className="font-semibold">{pet.name}</p>
              <Badge variant="secondary">{speciesLabel}</Badge>
            </div>
            <p className="mt-1 truncate text-sm text-muted-foreground">
              {pet.breed || t("Breed not set")} · {pet.weight_kg} kg
            </p>
          </div>
        </div>
        {user && savedPets.length > 1 && (
          <label className="grid w-full gap-1.5 text-sm font-medium sm:w-auto sm:min-w-48">
            <span>{t("Choose a pet")}</span>
            <Select
              value={pet.id}
              onValueChange={(value) => {
                if (value) navigate(`/pet-box?petId=${encodeURIComponent(value)}`)
              }}
            >
              <SelectTrigger className="h-10 w-full bg-card">
                <SelectValue>{pet.name}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {savedPets.map((savedPet) => (
                  <SelectItem key={savedPet.id} value={savedPet.id}>{savedPet.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        )}
      </Card>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[1fr_320px]">
        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">{t("Monthly essentials")}</h2>
              <p className="mt-1 text-xs text-muted-foreground">{t("One pack per category in each cycle")}</p>
            </div>
            <span className="text-xs text-muted-foreground">
              {t("Excluded products: {count}", { count: excludedCount })} · {t("Out-of-stock products in catalog: {count}", { count: outOfStockCount })}
            </span>
          </div>

          <div className="mb-5">
            <p className="mb-2 text-sm font-semibold">{t("Choose your box group")}</p>
            <div role="group" aria-label={t("Choose your box group")} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {[...boxGroups, ...(customGroup ? [customGroup] : [])].map((group) => {
                const isSelected = group.id === selectedGroupId
                const isCustomGroup = group.id === CUSTOM_GROUP_ID
                return (
                  <button
                    key={group.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      selectedGroupIdRef.current = group.id
                      setSelectedGroupId(group.id)
                      const nextSlots = getBoxBuilderSlots(group, slots)
                      const nextProductIds = new Set(nextSlots.flatMap((slot) =>
                        [slot.recommended_product, ...slot.alternatives]
                          .filter((product): product is Product => product !== null)
                          .map((product) => product.id),
                      ))
                      setSelectedExtraQuantities((current) =>
                        Object.fromEntries(
                          Object.entries(current).filter(([productId]) => !nextProductIds.has(productId)),
                        ),
                      )
                      setSelectedIds(isCustomGroup
                        ? []
                        : nextSlots.flatMap((slot) =>
                            slot.recommended_product ? [slot.recommended_product.id] : [],
                          ))
                      setCartError("")
                    }}
                    className={`relative min-h-32 rounded-xl border bg-card p-4 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                      isSelected
                        ? "border-brand shadow-md ring-2 ring-brand"
                        : "border-border hover:border-brand/60 hover:shadow-sm"
                    }`}
                  >
                    {isSelected && (
                      <span aria-hidden="true" className="absolute right-2.5 top-2.5 grid size-5 place-items-center rounded-full bg-brand text-white">
                        <Check className="size-3.5" strokeWidth={3} />
                      </span>
                    )}
                    <span
                      aria-hidden="true"
                      className={`mx-auto mb-2 grid size-9 place-items-center rounded-full text-lg ${
                        isSelected ? "bg-brand-blush" : "bg-muted"
                      }`}
                    >
                      {getGroupIcon(group)}
                    </span>
                    <span className={`block text-sm font-semibold ${isSelected ? "text-primary" : ""}`}>
                      {isCustomGroup
                        ? t("Create your own box")
                        : language === "vi" ? group.name_vi : group.name_en}
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                      {isCustomGroup
                        ? t("Choose categories and products to match your pet's preferences.")
                        : language === "vi" ? group.description_vi : group.description_en}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {boxSlots.map((slot) => {
              const candidates = [slot.recommended_product, ...slot.alternatives]
                .filter((product): product is Product => product !== null)
              const selected = candidates.find((product) => selectedIds.includes(product.id)) ?? null
              return (
                <Card key={slot.key} className="min-w-0 border-border p-4 shadow-none">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold">
                      {language === "vi" ? slot.name_vi : slot.name_en}
                    </h3>
                    {slot.required && (
                      <span className="rounded-full bg-brand-blush px-2 py-0.5 text-[11px] font-medium text-primary">
                        {t("Required")}
                      </span>
                    )}
                    {!slot.required && (
                      <label className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          className="size-4 accent-primary"
                          checked={selected !== null}
                          onChange={(event) => toggleSlot(slot, event.target.checked)}
                        />
                        {t("Include in box")}
                      </label>
                    )}
                  </div>
                  {candidates.length === 0 ? (
                    <p className="mt-3 text-sm text-muted-foreground">{t("No product available for this category yet.")}</p>
                  ) : !slot.required && !selected ? (
                    <p className="mt-3 text-sm text-muted-foreground">{t("Enable this category to add one pack to the box.")}</p>
                  ) : (
                    <>
                      <Select
                        value={selected?.id ?? ""}
                        onValueChange={(value) => {
                          if (value) chooseSlotProduct(slot, value)
                        }}
                      >
                        <SelectTrigger className="mt-3 h-10 w-full bg-card text-sm">
                          <SelectValue>
                            <span className="truncate">{selected?.name ?? t("Choose a product")}</span>
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {candidates.map((product) => (
                            <SelectItem key={product.id} value={product.id}>
                              <span className="flex min-w-0 flex-col">
                                <span className="truncate">{product.name}</span>
                                <span className={`text-xs ${product.stock_quantity > 0 ? "text-muted-foreground" : "text-destructive"}`}>
                                  {product.stock_quantity > 0
                                    ? t("In stock: {quantity}", { quantity: product.stock_quantity })
                                    : t("Out of stock")}
                                </span>
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {selected && (
                        <div className="mt-3 flex items-center gap-3">
                          {selected.image_url
                            ? <img src={selected.image_url} alt={selected.name} className="size-16 rounded-lg object-cover" />
                            : <div className="grid size-16 place-items-center rounded-lg bg-muted text-xl" aria-hidden="true">🐾</div>}
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-sm font-medium">{selected.name}</p>
                            <p className="mt-1 text-sm font-bold">{formatVnd(selected.price_vnd)}</p>
                            <p className={`mt-1 text-xs ${selected.stock_quantity > 0 ? "text-ink-leaf " : "text-destructive"}`}>
                              {selected.stock_quantity > 0
                                ? t("In stock: {quantity}", { quantity: selected.stock_quantity })
                                : t("Out of stock")}
                            </p>
                          </div>
                          <p className="shrink-0 text-xs text-muted-foreground">×{slot.quantity_per_cycle}</p>
                        </div>
                      )}
                    </>
                  )}
                </Card>
              )
            })}
          </div>

          <Card className="mt-6 gap-0 border-border p-5 shadow-none">
            <div className="mb-4">
              <h2 className="text-lg font-bold">{t("Add other products")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("Choose additional items beyond this preset box composition.")}
              </p>
            </div>
            {extraProductsError ? (
              <Card
                role="alert"
                className="border-border p-4 text-sm text-destructive shadow-none"
              >
                {t("Could not load additional products.")}
                <Button
                  type="button"
                  variant="link"
                  onClick={() => void loadRecommendations()}
                  className="ml-2"
                >
                  {t("Try again")}
                </Button>
              </Card>
            ) : (
              <>
                <Input
                  type="search"
                  value={extraProductSearch}
                  onChange={(event) => setExtraProductSearch(event.target.value)}
                  placeholder={t("Search products to add")}
                  aria-label={t("Search products to add")}
                />
                <p className="mt-3 text-xs font-medium text-foreground/75">
                  {t(normalizedExtraProductSearch ? "Search results" : "Suggested products")}
                </p>
                {visibleExtraProducts.length === 0 ? (
                  <Card className="mt-2 border-border p-4 text-sm text-muted-foreground shadow-none">
                    {normalizedExtraProductSearch
                      ? t("No products match your search.")
                      : t("No other suitable products are available.")}
                  </Card>
                ) : (
                  <div className="mt-2">
                    {visibleExtraProducts.length > 10 && (
                      <p className="mb-2 text-xs text-muted-foreground">
                        {t("Scroll inside this list to see more products.")}
                      </p>
                    )}
                    <div
                      role="region"
                      aria-label={t("Additional product options")}
                      tabIndex={0}
                      className="-mx-1 max-h-[34rem] overflow-y-auto overscroll-contain p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="grid gap-3 sm:grid-cols-2">
                        {visibleExtraProducts.map((product) => {
                          const quantity = selectedExtraQuantities[product.id] ?? 0
                          const selected = quantity > 0
                          const inStock = product.stock_quantity > 0
                          const maxQuantity = Math.min(product.stock_quantity, 99)
                          return (
                            <div
                              key={product.id}
                              className={`rounded-xl border bg-background p-3 transition-all ${
                                selected
                                  ? "border-brand bg-card shadow-sm ring-1 ring-brand"
                                  : "border-border hover:border-brand/60 hover:bg-card"
                              } ${inStock ? "" : "opacity-60"}`}
                            >
                              <label className={`flex items-center gap-3 ${inStock ? "cursor-pointer" : "cursor-not-allowed"}`}>
                                <input
                                  type="checkbox"
                                  className="size-4 shrink-0 accent-primary"
                                  checked={selected}
                                  disabled={!inStock}
                                  aria-label={`${t("Add product to each cycle")}: ${product.name}`}
                                  onChange={(event) => {
                                    setSelectedExtraQuantities((current) => {
                                      if (event.target.checked) {
                                        return { ...current, [product.id]: current[product.id] ?? 1 }
                                      }
                                      const next = { ...current }
                                      delete next[product.id]
                                      return next
                                    })
                                  }}
                                />
                                {product.image_url
                                  ? <img src={product.image_url} alt="" className="size-16 shrink-0 rounded-lg bg-white object-contain p-1" />
                                  : <div className="grid size-16 shrink-0 place-items-center rounded-md bg-muted text-xl" aria-hidden="true">🐾</div>}
                                <span className="min-w-0 flex-1">
                                  <span className="block line-clamp-2 text-sm font-medium">{product.name}</span>
                                  <span className="mt-1 block text-sm font-bold text-primary">{formatVnd(product.price_vnd)}</span>
                                  <span className={`mt-1 block text-xs ${inStock ? "text-brand-leaf" : "text-destructive"}`}>
                                    {inStock
                                      ? t("In stock: {quantity}", { quantity: product.stock_quantity })
                                      : t("Out of stock")}
                                  </span>
                                </span>
                              </label>
                              {selected && (
                                <div className="mt-3 flex items-center justify-between border-t border-border pt-2">
                                  <span className="text-xs font-medium text-muted-foreground">
                                    {t("Quantity per cycle")}
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="icon"
                                      disabled={quantity <= 1}
                                      aria-label={t("Decrease quantity for {productName}", { productName: product.name })}
                                      onClick={() => setSelectedExtraQuantities((current) => ({
                                        ...current,
                                        [product.id]: Math.max(1, (current[product.id] ?? 1) - 1),
                                      }))}
                                    >
                                      <Minus aria-hidden="true" />
                                    </Button>
                                    <span aria-live="polite" className="min-w-8 text-center text-sm font-semibold tabular-nums">
                                      {quantity}
                                    </span>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="icon"
                                      disabled={quantity >= maxQuantity}
                                      aria-label={t("Increase quantity for {productName}", { productName: product.name })}
                                      onClick={() => setSelectedExtraQuantities((current) => ({
                                        ...current,
                                        [product.id]: Math.min(maxQuantity, (current[product.id] ?? 1) + 1),
                                      }))}
                                    >
                                      <Plus aria-hidden="true" />
                                    </Button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </Card>
        </section>

          <form onSubmit={checkout}>
          <Card className="sticky top-24 min-w-0 border-border p-5 shadow-none">
            <h2 className="text-lg font-bold">{t("Box summary")}</h2>
            <label className="mt-4 grid gap-1.5 text-sm font-medium">{t("Prepaid cycles")}
              <Select
                value={String(cyclesCount)}
                onValueChange={(value) => {
                  if (value) setCyclesCount(Number(value) as 1 | 3 | 6 | 12)
                }}
              >
                <SelectTrigger className="h-10 w-full bg-card font-normal">
                  <SelectValue>{t(cyclesCount === 1 ? "1 cycle" : `${cyclesCount} cycles`)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">{t("1 cycle")}</SelectItem>
                  <SelectItem value="3">{t("3 cycles")}</SelectItem>
                  <SelectItem value="6">{t("6 cycles")}</SelectItem>
                  <SelectItem value="12">{t("12 cycles")}</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <p className="mt-1 text-xs text-muted-foreground">{t("One cycle equals 30 days.")}</p>
            <div className="mt-4 flex justify-between text-sm"><span>{t("Selected products")}</span><span>{selectedProductCount}</span></div>
            <div className="mt-3 flex justify-between border-t border-border pt-3 text-sm"><span>{t("Price per box")}</span><span>{formatVnd(total)}</span></div>
            <div className="mt-2 flex justify-between font-bold"><span>{t("Package total (paid upfront)")}</span><span>{formatVnd(total * cyclesCount)}</span></div>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">{t("After the prepaid package, renew manually.")}</p>
            {user && (
              <div className="mt-4 grid min-w-0 gap-3 border-t border-border pt-4">
                <DeliveryAddressFields key={user.id} value={deliveryDetails} onChange={setDeliveryDetails} />
              </div>
            )}
            {(hasOutOfStockSelection || !requiredSlotsAvailable) && <p className="mt-3 text-xs text-destructive">{t("Some essential items are currently out of stock.")}</p>}
            {cartError && <p role="alert" className="mt-3 text-xs text-destructive">{t(cartError)}</p>}
            <Button type="submit" disabled={isSubmitting || selectedProducts.length < 2 || !requiredSlotsAvailable || hasOutOfStockSelection} className="mt-5 h-11 w-full rounded-lg bg-primary text-primary-foreground hover:bg-primary/90">
              {isSubmitting ? t("Preparing payment...") : t(user ? "Continue to checkout" : "Sign in to subscribe")}
            </Button>
          </Card>
          </form>
      </div>
    </div>
  )
}
