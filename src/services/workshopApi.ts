import type { CustomerQuotation, LiveEstimateLine, ProcurementApprovalPolicy, ProcurementDecisionRecord, ProcurementPolicyPreview, SupplierReturn } from '../types/procurementWorkflow'

const configuredApiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')
const apiBaseUrl = configuredApiBaseUrl

function apiActivity(delta: 1 | -1) { window.dispatchEvent(new CustomEvent('cw:api-activity', { detail: { delta } })) }

let csrfTokenCache: string | null = null
let csrfTokenRequest: Promise<string> | null = null
let selectedCompanyContext = localStorage.getItem('cw.workshop.selectedCompany') || ''

async function getCsrfToken(): Promise<string> {
  if (csrfTokenCache) return csrfTokenCache
  if (csrfTokenRequest) return csrfTokenRequest

  csrfTokenRequest = (async () => {
    try {
      const res = await fetch(`${apiBaseUrl}/api/method/workshop.api.auth.csrf_token`, {
        credentials: 'include',
      })
      if (res.ok) {
        const data = (await res.json()) as { message?: { csrf_token?: string } }
        if (data.message?.csrf_token) {
          csrfTokenCache = data.message.csrf_token
          return csrfTokenCache
        }
      }
    } catch {
      // Fall through
    }
    return 'none'
  })().finally(() => { csrfTokenRequest = null })

  return csrfTokenRequest
}

function clearCsrfCache() {
  csrfTokenCache = null
  csrfTokenRequest = null
}

const GET_CACHE_TTL_MS = 8000
const getResponseCache = new Map<string, { expiresAt: number; value: unknown }>()
const inFlightGets = new Map<string, Promise<unknown>>()

function clearGetCache() {
  getResponseCache.clear()
}

function getCacheKey(path: string) {
  return `${selectedCompanyContext}:${path}`
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  headers?: Record<string, string>
  silent?: boolean
  /** GET responses are coalesced and briefly cached by default. */
  cache?: boolean
  signal?: AbortSignal
}

type QueryValue = string | number | boolean | null | undefined

export type CWUserDto = {
  id: string
  fullName: string
  email: string
  mobile: string
  roleIds: string[]
  shopIds: string[]
  status: string
  createdAt: string
  updatedAt: string
}

export type AuthSessionDto = {
  ok?: boolean
  user: CWUserDto
  capabilities: string[]
  siteName?: string
}

type FrappeResponse<T> = {
  message: T
}

export type WorkshopNavigation = { companies: Array<{ id: string; name: string; currency?: string }>; shops: Array<{ id: string; name: string; companyId?: string; type: string; status: string }>; companyIds: string[]; shopIds: string[]; capabilities: string[] }

export type ApiListResponse<T> = {
  data: T[]
  meta: {
    page: number
    pageSize: number
    total: number
    [key: string]: number
  }
}

export type GatepassSettlementDetailDto = {
  appointmentStatus?: string
  paymentStatus?: string
  gatePassIssuedAt?: string | null
  customerId?: string
  vehicleId?: string
  assignedSAUserId?: string | null
  assignedQCUserId?: string | null
  serviceOrderId?: string | null
  serviceOrderStatus?: string | null
  serviceOrderVersion?: number
  serviceOrderTotal?: number
  jobs?: Array<{ id: string; status?: string }>
  salesOrderId?: string | null
  salesOrderDocstatus?: number | null
  qcStatus?: string | null
  qcReviewer?: string | null
  qcReviewedAt?: string | null
  qcNote?: string
  salesInvoiceIds?: string[]
  salesInvoiceId?: string | null
  draftSalesInvoiceIds?: string[]
  salesInvoiceDocstatus?: number | null
  salesInvoiceStatus?: string
  invoiceTotal?: number
  outstandingAmount?: number
  settledAmount?: number
  paymentEntries?: Array<Record<string, unknown>>
  creditNotes?: Array<Record<string, unknown>>
  settlementMethod?: string | null
  settlementAmount?: number
  [key: string]: unknown
}

export type StockSettlementDetailDto = {
  masterDataRequestId?: string | null
  masterDataRequestStatus?: string | null
  stockEntryId?: string | null
  stockEntryDocstatus?: number | null
  itemCode?: string | null
  warehouseId?: string | null
  quantity?: number
  valuationRate?: number
  reason?: string | null
  evidence?: Record<string, string>
  attachments?: Array<{ id: string; fileName: string; fileUrl: string }>
  purchaseReceiptId?: string | null
  purchaseOrderId?: string | null
  purchaseInvoiceId?: string | null
  payableStatus?: string | null
  invoiceTotal?: number
  invoiceDocstatus?: number | null
  settlementReference?: string | null
  reconciliationStatus?: string | null
  reconciledBy?: string | null
  reconciledAt?: string | null
  bankTransactionId?: string | null
}

export type WorkshopFinancialClearanceDto = {
  id: string
  type?: string
  status?: string
  appointmentId?: string
  serviceOrderId?: string | null
  salesOrderId?: string | null
  salesOrderStatus?: string | null
  salesOrderDocstatus?: number | null
  requestedAmount?: number
  outstandingAmount?: number
  requestedByUserId?: string | null
  requestedAt?: string | null
  reviewedByUserId?: string | null
  reviewedAt?: string | null
  reviewNote?: string | null
  requestNote?: string | null
  companyId?: string | null
  shopId?: string | null
  masterDataRequestId?: string | null
  stockEntryId?: string | null
  purchaseReceiptId?: string | null
  purchaseOrderId?: string | null
  purchaseInvoiceId?: string | null
  bankTransactionId?: string | null
  paymentEntryId?: string | null
  settlementMethod?: string | null
  settlementAmount?: number
  settlementReference?: string | null
  reconciliationStatus?: string | null
  reconciledByUserId?: string | null
  reconciledAt?: string | null
  details?: GatepassSettlementDetailDto & StockSettlementDetailDto
}

export type GuardExitCheckDto = {
  allowed: boolean
  reason: string
  registrationNo: string
  pendingVehicleId?: string | null
  appointmentId?: string | null
  appointmentStatus?: string | null
  jobId?: string | null
  jobStatus?: string | null
  testDrive?: { id: string; status?: string } | null
  gateEvent?: unknown
}

export type RegistrationOcrResult = {
  fileId: string
  fileUrl: string
  rawText: string
  registrationNo: string
  components: { city: string; region: string; vehicleClass: string; series: string; number: string }
  confidence: number
  engine: string
  formatValid: boolean
  requiresConfirmation: boolean
  needsRetake: boolean
}

export type CWMasterDataRequest = {
  id: string
  company?: string | null
  requestType: 'Master Data' | 'Stock Entry'
  targetDoctype: string
  targetField: string
  requestedValue: string
  sourceRoute?: string
  context?: Record<string, unknown>
  stockPayload?: import('../types/inventoryWorkflow').StockRequestPayload
  sourceDetails?: { appointmentId?: string | null; customerId?: string | null; customerName?: string | null; vehicleId?: string | null; registrationNo?: string | null; appointmentStatus?: string | null; itemCode?: string | null; warehouseId?: string | null; quantity?: number | null; stockEntry?: string | null; stockStatus?: string | null; accountsClearanceId?: string | null; accountsClearanceStatus?: string | null }
  status: 'Pending' | 'Accepted' | 'Accounts Review' | 'Approved' | 'Rejected' | 'Cancelled'
  requestedBy: string
  requestedAt: string
  acceptedBy?: string | null
  acceptedAt?: string | null
  acceptNote?: string | null
  accountsRequestedBy?: string | null
  accountsRequestedAt?: string | null
  accountsRequestNote?: string | null
  reviewedBy?: string | null
  reviewedAt?: string | null
  reviewNote?: string | null
}

async function readMessage<T>(response: Response): Promise<T> {
  const payload = (await response.json()) as FrappeResponse<T>
  return payload.message
}

async function ensureOk(response: Response, fallbackMessage: string) {
  if (response.ok) return

  let message = fallbackMessage
  try {
    const payload = (await response.json()) as {
      message?: unknown
      exception?: string
      _server_messages?: string
    }

    // Frappe sends user-friendly errors in _server_messages as a JSON-encoded
    // array of JSON-encoded objects: ["{\"message\":\"...\",\"title\":\"...\"}"]
    if (payload._server_messages) {
      try {
        const serverMsgs = JSON.parse(payload._server_messages) as string[]
        if (serverMsgs.length > 0) {
          const parsed = JSON.parse(serverMsgs[0]) as { message?: string; title?: string }
          const title = parsed.title ? `${parsed.title}: ` : ''
          if (parsed.message) message = `${title}${parsed.message.trim()}`
        }
      } catch {
        // Malformed _server_messages; fall through to other fields.
      }
    } else if (typeof payload.message === 'string') {
      message = payload.message
    } else if (payload.exception) {
      // Strip Python exception class prefix (e.g. "frappe.exceptions.ValidationError: msg" → "msg")
      const colonIdx = payload.exception.indexOf(':')
      message = colonIdx > -1 ? payload.exception.slice(colonIdx + 1).trim() : payload.exception
    }
  } catch {
    // Response was not JSON; keep the fallback message.
  }

  const error = new Error(message)
  window.dispatchEvent(new CustomEvent('cw:api-error-toast', { detail: { message } }))
  throw error
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET'
  const useCache = method === 'GET' && options.cache !== false
  const cacheKey = useCache ? getCacheKey(path) : ''

  if (useCache) {
    const cached = getResponseCache.get(cacheKey)
    if (cached && cached.expiresAt > Date.now()) return cached.value as T
    const pending = inFlightGets.get(cacheKey)
    if (pending) return pending as Promise<T>
  }

  const csrfHeaders: Record<string, string> = method !== 'GET' ? { 'X-Frappe-CSRF-Token': await getCsrfToken() } : {}

  const run = async (): Promise<T> => {
    if (!options.silent) apiActivity(1)
    try {
      const response = await fetch(`${apiBaseUrl}${path}`, {
        method,
        credentials: 'include',
        signal: options.signal,
        headers: {
          ...csrfHeaders,
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...(selectedCompanyContext ? { 'X-CW-Company': selectedCompanyContext } : {}),
          ...(options.headers ?? {}),
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
      })
      await ensureOk(response, 'Request failed')
      const value = await readMessage<T>(response)
      if (method !== 'GET') clearGetCache()
      return value
    } finally { if (!options.silent) apiActivity(-1) }
  }

  if (!useCache) return run()

  const pending = run().then((value) => {
    if (getResponseCache.size > 250) clearGetCache()
    getResponseCache.set(cacheKey, { expiresAt: Date.now() + GET_CACHE_TTL_MS, value })
    return value
  }).finally(() => { inFlightGets.delete(cacheKey) })
  inFlightGets.set(cacheKey, pending)
  return pending
}

function buildQuery(params: Record<string, QueryValue>) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    query.set(key, String(value))
  }
  return query.toString() ? `?${query.toString()}` : ''
}

async function uploadFile(input: { file: File; folder?: string; isPrivate?: boolean }): Promise<{ fileUrl: string; fileName: string; name: string }> {
  const csrfToken = await getCsrfToken()
  const form = new FormData()
  form.set('file', input.file)
  // Do not depend on a pre-created Frappe folder; records are linked after upload.
  if (input.isPrivate !== undefined) form.set('is_private', input.isPrivate ? '1' : '0')

  if (input.file.size > 25 * 1024 * 1024) throw new Error('The selected file exceeds the 25 MB upload limit.')
  apiActivity(1)
  try {
    const response = await fetch(`${apiBaseUrl}/api/method/upload_file`, {
      method: 'POST', credentials: 'include', headers: { 'X-Frappe-CSRF-Token': csrfToken }, body: form,
    })
    await ensureOk(response, 'File upload failed')
    return readMessage<{ file_url: string; file_name: string; name: string }>(response).then((message) => ({ fileUrl: message.file_url, fileName: message.file_name, name: message.name }))
  } finally { apiActivity(-1) }
}

export const workshopApi = {
  setCompanyContext(companyId: string) { selectedCompanyContext = companyId },
  async navigation(): Promise<WorkshopNavigation> { return request<WorkshopNavigation>('/api/method/workshop.api.portal.navigation') },
  async login(username: string, password: string): Promise<AuthSessionDto> {
    const csrfToken = await getCsrfToken()
    const body = new URLSearchParams()
    body.set('usr', username)
    body.set('pwd', password)
    body.set('csrf_token', csrfToken)

    const response = await fetch(`${apiBaseUrl}/api/method/workshop.api.auth.login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'X-Frappe-CSRF-Token': csrfToken,
      },
      body,
      credentials: 'include',
    })

    // After login, refresh cached CSRF token (Frappe rotates it)
    clearCsrfCache()
    clearGetCache()

    await ensureOk(response, 'Login failed')
    return readMessage<AuthSessionDto>(response)
  },

  async me(): Promise<AuthSessionDto | null> {
    const response = await fetch(`${apiBaseUrl}/api/method/workshop.api.auth.me`, {
      credentials: 'include',
    })

    if (response.status === 401 || response.status === 403) return null

    await ensureOk(response, 'Failed to restore session')
    return readMessage<AuthSessionDto>(response)
  },

  async logout(): Promise<void> {
    const csrfToken = await getCsrfToken()
    const response = await fetch(`${apiBaseUrl}/api/method/workshop.api.auth.logout`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'X-Frappe-CSRF-Token': csrfToken,
      },
    })

    if (response.status === 401) return
    await ensureOk(response, 'Logout failed')
    clearCsrfCache()
    clearGetCache()
  },

  async uploadFile(file: File, opts: { folder?: string; isPrivate?: boolean } = {}) {
    return uploadFile({ file, ...opts })
  },

  async readRegistrationPlate(fileUrl: string): Promise<RegistrationOcrResult> {
    return request<RegistrationOcrResult>('/api/method/workshop.api.ocr.registration_plate', {
      method: 'POST',
      body: { data: { fileUrl } },
    })
  },

  async listCustomers(params: {
    status?: import('../types/cw').CWCustomerStatus
    search?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWCustomer>> {
    return request<ApiListResponse<import('../types/cw').CWCustomer>>(
      `/api/method/workshop.api.customers.list${buildQuery({
        status: params.status,
        search: params.search,
        page: params.page,
        pageSize: params.pageSize,
      })}`,
    )
  },

  async getCustomer(id: string): Promise<import('../types/cw').CWCustomer> {
    return request<import('../types/cw').CWCustomer>(`/api/method/workshop.api.customers.get${buildQuery({ id })}`)
  },

  async createCustomer(input: {
    fullName: string
    phone: string
    email?: string
    status?: import('../types/cw').CWCustomerStatus
    type?: import('../types/cw').CWCustomerType
    address?: import('../types/cw').CWAddress
    occupation?: import('../types/cw').CWOccupation
    whatsappLink?: string
    facebookLink?: string
    linkedinLink?: string
    googleLink?: string
    corporate?: import('../types/cw').CWCorporateInfo
    isSelfDriven?: boolean
    driverName?: string
    driverPhone?: string
    isPersonalUse?: boolean
    customerDocuments?: import('../types/cw').CWCustomerDocument[]
  }): Promise<import('../types/cw').CWCustomer> {
    return request<import('../types/cw').CWCustomer>('/api/method/workshop.api.customers.create', {
      method: 'POST',
      body: { data: input },
    })
  },

  async updateCustomer(
    customerId: string,
    input: Partial<{
      fullName: string
      phone: string
      email?: string
      status: import('../types/cw').CWCustomerStatus
      type: import('../types/cw').CWCustomerType
      address: import('../types/cw').CWAddress
      occupation: import('../types/cw').CWOccupation
      whatsappLink: string
      facebookLink: string
      linkedinLink: string
      googleLink: string
      corporate: import('../types/cw').CWCorporateInfo
      isSelfDriven: boolean
      driverName: string
      driverPhone: string
      isPersonalUse: boolean
      customerDocuments: import('../types/cw').CWCustomerDocument[]
    }>,
  ): Promise<import('../types/cw').CWCustomer> {
    return request<import('../types/cw').CWCustomer>('/api/method/workshop.api.customers.update', {
      method: 'POST',
      body: { id: customerId, data: input },
    })
  },

  async verifyCustomer(customerId: string): Promise<import('../types/cw').CWCustomer> {
    return request<import('../types/cw').CWCustomer>('/api/method/workshop.api.customers.verify', { method: 'POST', body: { data: { id: customerId } } })
  },

  async listVehicles(params: {
    customerId?: string
    status?: import('../types/cw').CWVehicleStatus
    vehicleDocuments?: import('../types/cw').CWGateVehicleDocument[]
    search?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWVehicle>> {
    return request<ApiListResponse<import('../types/cw').CWVehicle>>(
      `/api/method/workshop.api.vehicles.list${buildQuery({
        customerId: params.customerId,
        status: params.status,
        search: params.search,
        page: params.page,
        pageSize: params.pageSize,
      })}`,
    )
  },

  async getVehicle(id: string): Promise<import('../types/cw').CWVehicle> {
    return request<import('../types/cw').CWVehicle>(`/api/method/workshop.api.vehicles.get${buildQuery({ id })}`)
  },

  async createVehicle(input: {
    customerId: string
    driverName?: string
    driverPhone?: string
    transporterName?: string
    transporterPhone?: string
    registrationNo: string
    make?: string
    model?: string
    vin?: string
    odometerKm?: number
    vehicleCategory?: import('../types/cw').CWVehicleCategory
    vehicleSize: import('../types/cw').CWVehicleSize
    modelYear?: number
    modelVariant?: string
    countryOfOrigin?: string
    countryOfAssembly?: string
    exteriorColor?: string
    exteriorColorCode?: string
    interiorColor?: string
    interiorColorCode?: string
    tyreSize?: string
    additionalNotes?: string
    status?: import('../types/cw').CWVehicleStatus
    vehicleDocuments?: import('../types/cw').CWGateVehicleDocument[]
  }): Promise<import('../types/cw').CWVehicle> {
    return request<import('../types/cw').CWVehicle>('/api/method/workshop.api.vehicles.create', {
      method: 'POST',
      body: { data: input },
    })
  },

  async updateVehicle(
    vehicleId: string,
    input: Partial<{
      customerId: string
      driverName?: string
      driverPhone?: string
      transporterName?: string
      transporterPhone?: string
      registrationNo: string
      make?: string
      model?: string
      vin?: string
      odometerKm?: number
      vehicleCategory?: import('../types/cw').CWVehicleCategory
      vehicleSize: import('../types/cw').CWVehicleSize
      modelYear?: number
      modelVariant?: string
      countryOfOrigin?: string
      countryOfAssembly?: string
      exteriorColor?: string
      exteriorColorCode?: string
      interiorColor?: string
      interiorColorCode?: string
      tyreSize?: string
      additionalNotes?: string
      status?: import('../types/cw').CWVehicleStatus
      vehicleDocuments: import('../types/cw').CWGateVehicleDocument[]
    }>,
  ): Promise<import('../types/cw').CWVehicle> {
    return request<import('../types/cw').CWVehicle>('/api/method/workshop.api.vehicles.update', {
      method: 'POST',
      body: { id: vehicleId, data: input },
    })
  },

  async verifyVehicle(vehicleId: string): Promise<import('../types/cw').CWVehicle> {
    return request<import('../types/cw').CWVehicle>('/api/method/workshop.api.vehicles.verify', { method: 'POST', body: { data: { id: vehicleId } } })
  },

  async transferVehicleOwnership(input: { vehicleId: string; newCustomerId: string; effectiveDate: string; reason: string; proofFileUrl?: string; notes?: string }): Promise<{ vehicle: import('../types/cw').CWVehicle; transfer: import('../types/cw').CWVehicleOwnershipTransfer }> {
    return request<{ vehicle: import('../types/cw').CWVehicle; transfer: import('../types/cw').CWVehicleOwnershipTransfer }>('/api/method/workshop.api.vehicles.transfer_ownership', { method: 'POST', body: { data: input } })
  },

  async vehicleOwnershipHistory(vehicleId: string, pageSize = 50): Promise<ApiListResponse<import('../types/cw').CWVehicleOwnershipTransfer>> {
    return request<ApiListResponse<import('../types/cw').CWVehicleOwnershipTransfer>>(`/api/method/workshop.api.vehicles.ownership_history${buildQuery({ vehicleId, pageSize })}`)
  },

  async listShops(): Promise<ApiListResponse<import('../types/cw').CWShop>> {
    return request<ApiListResponse<import('../types/cw').CWShop>>('/api/method/workshop.api.shops.list')
  },

  async createShop(input: {
    name: string
    type: import('../types/cw').CWShopType
    description?: string
    status?: import('../types/cw').CWShopStatus
  }): Promise<import('../types/cw').CWShop> {
    return request<import('../types/cw').CWShop>('/api/method/workshop.api.shops.create', {
      method: 'POST',
      body: { data: input },
    })
  },

  async updateShop(
    shopId: string,
    input: {
      name: string
      type: import('../types/cw').CWShopType
      description: string
    },
  ): Promise<import('../types/cw').CWShop> {
    return request<import('../types/cw').CWShop>('/api/method/workshop.api.shops.update', {
      method: 'POST',
      body: { id: shopId, data: input },
    })
  },

  async setShopStatus(
    shopId: string,
    status: import('../types/cw').CWShopStatus,
  ): Promise<import('../types/cw').CWShop> {
    return request<import('../types/cw').CWShop>('/api/method/workshop.api.shops.set_status', {
      method: 'POST',
      body: { id: shopId, status },
    })
  },

  async listRoles(includeSystem = false): Promise<ApiListResponse<import('../types/cw').CWRole>> {
    const query = new URLSearchParams()
    if (includeSystem) query.set('includeSystem', '1')
    const suffix = query.toString() ? `?${query.toString()}` : ''
    return request<ApiListResponse<import('../types/cw').CWRole>>(
      `/api/method/workshop.api.roles.list${suffix}`,
    )
  },

  async createRole(input: {
    name: string
    status?: import('../types/cw').CWRoleStatus
  }): Promise<import('../types/cw').CWRole> {
    return request<import('../types/cw').CWRole>('/api/method/workshop.api.roles.create', {
      method: 'POST',
      body: { data: input },
    })
  },

  async updateRole(
    roleId: string,
    input: {
      name: string
    },
  ): Promise<import('../types/cw').CWRole> {
    return request<import('../types/cw').CWRole>('/api/method/workshop.api.roles.update', {
      method: 'POST',
      body: { id: roleId, data: input },
    })
  },

  async setRoleStatus(
    roleId: string,
    status: import('../types/cw').CWRoleStatus,
  ): Promise<import('../types/cw').CWRole> {
    return request<import('../types/cw').CWRole>('/api/method/workshop.api.roles.set_status', {
      method: 'POST',
      body: { id: roleId, status },
    })
  },

  async listBays(params: {
    shopId?: string
    status?: import('../types/cw').CWBayStatus
    search?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWBay>> {
    const query = new URLSearchParams()
    if (params.shopId) query.set('shopId', params.shopId)
    if (params.status) query.set('status', params.status)
    if (params.search) query.set('search', params.search)
    if (params.page) query.set('page', String(params.page))
    if (params.pageSize) query.set('pageSize', String(params.pageSize))
    const suffix = query.toString() ? `?${query.toString()}` : ''
    return request<ApiListResponse<import('../types/cw').CWBay>>(
      `/api/method/workshop.api.bays.list${suffix}`,
    )
  },

  async createBay(input: {
    shopId: string
    name: string
    status?: import('../types/cw').CWBayStatus
  }): Promise<import('../types/cw').CWBay> {
    return request<import('../types/cw').CWBay>('/api/method/workshop.api.bays.create', {
      method: 'POST',
      body: { data: input },
    })
  },

  async updateBay(
    bayId: string,
    input: {
      name: string
      status: import('../types/cw').CWBayStatus
    },
  ): Promise<import('../types/cw').CWBay> {
    return request<import('../types/cw').CWBay>('/api/method/workshop.api.bays.update', {
      method: 'POST',
      body: { id: bayId, data: input },
    })
  },

  async setBayStatus(
    bayId: string,
    status: import('../types/cw').CWBayStatus,
  ): Promise<import('../types/cw').CWBay> {
    return request<import('../types/cw').CWBay>('/api/method/workshop.api.bays.set_status', {
      method: 'POST',
      body: { id: bayId, status },
    })
  },

  async listUsers(params: {
    status?: import('../types/cw').CWUserStatus
    shopId?: string
    roleId?: string
    search?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWUser>> {
    const query = new URLSearchParams()
    if (params.status) query.set('status', params.status)
    if (params.shopId) query.set('shopId', params.shopId)
    if (params.roleId) query.set('roleId', params.roleId)
    if (params.search) query.set('search', params.search)
    if (params.page) query.set('page', String(params.page))
    if (params.pageSize) query.set('pageSize', String(params.pageSize))
    const suffix = query.toString() ? `?${query.toString()}` : ''
    return request<ApiListResponse<import('../types/cw').CWUser>>(
      `/api/method/workshop.api.users.list${suffix}`,
    )
  },

  async userHeartbeat(): Promise<{ userId: string; online: boolean; lastSeenAt: string }> {
    return request<{ userId: string; online: boolean; lastSeenAt: string }>('/api/method/workshop.api.users.heartbeat', { method: 'POST', body: {} })
  },

  async createUser(input: {
    fullName: string
    email: string
    mobile: string
    roleIds: string[]
    shopIds: string[]
    status?: import('../types/cw').CWUserStatus
    password?: string
  }): Promise<import('../types/cw').CWUser> {
    return request<import('../types/cw').CWUser>('/api/method/workshop.api.users.create', {
      method: 'POST',
      body: { data: input },
    })
  },

  async updateUser(
    userId: string,
    input: {
      fullName: string
      email: string
      mobile: string
      roleIds: string[]
      shopIds: string[]
      status: import('../types/cw').CWUserStatus
      password?: string
    },
  ): Promise<import('../types/cw').CWUser> {
    return request<import('../types/cw').CWUser>('/api/method/workshop.api.users.update', {
      method: 'POST',
      body: { id: userId, data: input },
    })
  },

  async setUserStatus(
    userId: string,
    status: import('../types/cw').CWUserStatus,
  ): Promise<import('../types/cw').CWUser> {
    return request<import('../types/cw').CWUser>('/api/method/workshop.api.users.set_status', {
      method: 'POST',
      body: { id: userId, status },
    })
  },

  async listConcernCategories(params: {
    shopId?: string
    status?: import('../types/cw').CWConcernCategoryStatus
    search?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWConcernCategory>> {
    const query = new URLSearchParams()
    if (params.shopId) query.set('shopId', params.shopId)
    if (params.status) query.set('status', params.status)
    if (params.search) query.set('search', params.search)
    if (params.page) query.set('page', String(params.page))
    if (params.pageSize) query.set('pageSize', String(params.pageSize))
    const suffix = query.toString() ? `?${query.toString()}` : ''
    return request<ApiListResponse<import('../types/cw').CWConcernCategory>>(
      `/api/method/workshop.api.concerns.categories_list${suffix}`,
    )
  },

  async createConcernCategory(input: {
    name: string
    shopId: string
    status?: import('../types/cw').CWConcernCategoryStatus
  }): Promise<import('../types/cw').CWConcernCategory> {
    return request<import('../types/cw').CWConcernCategory>(
      '/api/method/workshop.api.concerns.create_category',
      {
        method: 'POST',
        body: { data: input },
      },
    )
  },

  async updateConcernCategory(
    categoryId: string,
    input: {
      name: string
      shopId?: string
      status: import('../types/cw').CWConcernCategoryStatus
    },
  ): Promise<import('../types/cw').CWConcernCategory> {
    return request<import('../types/cw').CWConcernCategory>(
      '/api/method/workshop.api.concerns.update_category',
      {
        method: 'POST',
        body: { id: categoryId, data: input },
      },
    )
  },

  async setConcernCategoryStatus(
    categoryId: string,
    status: import('../types/cw').CWConcernCategoryStatus,
  ): Promise<import('../types/cw').CWConcernCategory> {
    return request<import('../types/cw').CWConcernCategory>(
      '/api/method/workshop.api.concerns.set_category_status',
      {
        method: 'POST',
        body: { id: categoryId, status },
      },
    )
  },

  async listConcerns(params: {
    categoryId?: string
    status?: import('../types/cw').CWConcernStatus
    search?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWConcern>> {
    const query = new URLSearchParams()
    if (params.categoryId) query.set('categoryId', params.categoryId)
    if (params.status) query.set('status', params.status)
    if (params.search) query.set('search', params.search)
    if (params.page) query.set('page', String(params.page))
    if (params.pageSize) query.set('pageSize', String(params.pageSize))
    const suffix = query.toString() ? `?${query.toString()}` : ''
    return request<ApiListResponse<import('../types/cw').CWConcern>>(
      `/api/method/workshop.api.concerns.list${suffix}`,
    )
  },

  async createConcern(input: {
    categoryId: string
    code: string
    name: string
    sourceSystem?: string
    externalReference?: string
    processTimeMins?: number
    status?: import('../types/cw').CWConcernStatus
  }): Promise<import('../types/cw').CWConcern> {
    return request<import('../types/cw').CWConcern>('/api/method/workshop.api.concerns.create', {
      method: 'POST',
      body: { data: input },
    })
  },

  async updateConcern(
    concernId: string,
    input: {
      categoryId?: string
      code?: string
      name: string
      sourceSystem?: string
      externalReference?: string
      processTimeMins?: number
      status: import('../types/cw').CWConcernStatus
    },
  ): Promise<import('../types/cw').CWConcern> {
    return request<import('../types/cw').CWConcern>('/api/method/workshop.api.concerns.update', {
      method: 'POST',
      body: { id: concernId, data: input },
    })
  },

  async setConcernStatus(
    concernId: string,
    status: import('../types/cw').CWConcernStatus,
  ): Promise<import('../types/cw').CWConcern> {
    return request<import('../types/cw').CWConcern>('/api/method/workshop.api.concerns.set_status', {
      method: 'POST',
      body: { id: concernId, status },
    })
  },

  async listServices(params: {
    shopId?: string
    status?: import('../types/cw').CWServiceStatus
    search?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWService>> {
    const query = new URLSearchParams()
    if (params.shopId) query.set('shopId', params.shopId)
    if (params.status) query.set('status', params.status)
    if (params.search) query.set('search', params.search)
    if (params.page) query.set('page', String(params.page))
    if (params.pageSize) query.set('pageSize', String(params.pageSize))
    const suffix = query.toString() ? `?${query.toString()}` : ''
    return request<ApiListResponse<import('../types/cw').CWService>>(
      `/api/method/workshop.api.services.list${suffix}`,
    )
  },

  async createService(input: {
    code: string
    category: string
    section?: string
    description: string
    vehicleSize?: import('../types/cw').CWVehicleSize
    severity?: import('../types/cw').CWServiceSeverity
    processTimeMins: number
    ratePerHr?: number
    price: number
    shopId: string
    stages?: import('../types/cw').CWServiceStageDefinition[]
    status?: import('../types/cw').CWServiceStatus
  }): Promise<import('../types/cw').CWService> {
    return request<import('../types/cw').CWService>('/api/method/workshop.api.services.create', {
      method: 'POST',
      body: { data: input },
    })
  },

  async updateService(
    serviceId: string,
    input: {
      code: string
      category: string
      section?: string
      description: string
      vehicleSize?: import('../types/cw').CWVehicleSize
      severity?: import('../types/cw').CWServiceSeverity
      processTimeMins: number
      ratePerHr?: number
      price: number
      shopId: string
      stages?: import('../types/cw').CWServiceStageDefinition[]
      status: import('../types/cw').CWServiceStatus
    },
  ): Promise<import('../types/cw').CWService> {
    return request<import('../types/cw').CWService>('/api/method/workshop.api.services.update', {
      method: 'POST',
      body: { id: serviceId, data: input },
    })
  },

  async setServiceStatus(
    serviceId: string,
    status: import('../types/cw').CWServiceStatus,
  ): Promise<import('../types/cw').CWService> {
    return request<import('../types/cw').CWService>('/api/method/workshop.api.services.set_status', {
      method: 'POST',
      body: { id: serviceId, status },
    })
  },

  async listTeams(params: {
    status?: import('../types/cw').CWTeamStatus
    search?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWTeam>> {
    const query = new URLSearchParams()
    if (params.status) query.set('status', params.status)
    if (params.search) query.set('search', params.search)
    if (params.page) query.set('page', String(params.page))
    if (params.pageSize) query.set('pageSize', String(params.pageSize))
    const suffix = query.toString() ? `?${query.toString()}` : ''
    return request<ApiListResponse<import('../types/cw').CWTeam>>(
      `/api/method/workshop.api.teams.list${suffix}`,
    )
  },

  async createTeam(input: {
    name: string
    seUserId: string
    technicianUserIds: string[]
    status?: import('../types/cw').CWTeamStatus
  }): Promise<import('../types/cw').CWTeam> {
    return request<import('../types/cw').CWTeam>('/api/method/workshop.api.teams.create', {
      method: 'POST',
      body: { data: input },
    })
  },

  async updateTeam(
    teamId: string,
    input: {
      name: string
      seUserId: string
      technicianUserIds: string[]
      status: import('../types/cw').CWTeamStatus
    },
  ): Promise<import('../types/cw').CWTeam> {
    return request<import('../types/cw').CWTeam>('/api/method/workshop.api.teams.update', {
      method: 'POST',
      body: { id: teamId, data: input },
    })
  },

  async setTeamStatus(
    teamId: string,
    status: import('../types/cw').CWTeamStatus,
  ): Promise<import('../types/cw').CWTeam> {
    return request<import('../types/cw').CWTeam>('/api/method/workshop.api.teams.set_status', {
      method: 'POST',
      body: { id: teamId, status },
    })
  },

  async getF1Config(): Promise<import('../types/cw').CWF1Config> {
    return request<import('../types/cw').CWF1Config>('/api/method/workshop.api.settings.get_f1_config')
  },

  async setF1Config(input: { returnWindowDays: number }): Promise<import('../types/cw').CWF1Config> {
    return request<import('../types/cw').CWF1Config>('/api/method/workshop.api.settings.set_f1_config', {
      method: 'POST',
      body: { data: input },
    })
  },

  async listTaskTemplates(params: {
    shopId?: string
    status?: import('../types/cw').CWTaskTemplateStatus
    search?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWTaskTemplate>> {
    const query = new URLSearchParams()
    if (params.shopId) query.set('shopId', params.shopId)
    if (params.status) query.set('status', params.status)
    if (params.search) query.set('search', params.search)
    if (params.page) query.set('page', String(params.page))
    if (params.pageSize) query.set('pageSize', String(params.pageSize))
    const suffix = query.toString() ? `?${query.toString()}` : ''
    return request<ApiListResponse<import('../types/cw').CWTaskTemplate>>(
      `/api/method/workshop.api.task_templates.list${suffix}`,
    )
  },

  async createTaskTemplate(input: {
    shopId: string
    name: string
    description?: string
    status?: import('../types/cw').CWTaskTemplateStatus
    fields?: import('../types/cw').CWTaskField[]
  }): Promise<import('../types/cw').CWTaskTemplate> {
    return request<import('../types/cw').CWTaskTemplate>('/api/method/workshop.api.task_templates.create', {
      method: 'POST',
      body: { data: input },
    })
  },

  async updateTaskTemplate(
    templateId: string,
    input: {
      shopId: string
      name: string
      description: string
      status: import('../types/cw').CWTaskTemplateStatus
      fields?: import('../types/cw').CWTaskField[]
    },
  ): Promise<import('../types/cw').CWTaskTemplate> {
    return request<import('../types/cw').CWTaskTemplate>('/api/method/workshop.api.task_templates.update', {
      method: 'POST',
      body: { id: templateId, data: input },
    })
  },

  async setTaskTemplateStatus(
    templateId: string,
    status: import('../types/cw').CWTaskTemplateStatus,
  ): Promise<import('../types/cw').CWTaskTemplate> {
    return request<import('../types/cw').CWTaskTemplate>('/api/method/workshop.api.task_templates.set_status', {
      method: 'POST',
      body: { id: templateId, status },
    })
  },

  async addTaskTemplateField(
    templateId: string,
    input: {
      label: string
      type: import('../types/cw').CWTaskFieldType
      required: boolean
      options?: string[]
    },
  ): Promise<import('../types/cw').CWTaskField> {
    return request<import('../types/cw').CWTaskField>('/api/method/workshop.api.task_templates.add_field', {
      method: 'POST',
      body: { templateId, data: input },
    })
  },

  async updateTaskTemplateField(
    templateId: string,
    fieldId: string,
    input: {
      label: string
      type: import('../types/cw').CWTaskFieldType
      required: boolean
      options?: string[]
    },
  ): Promise<import('../types/cw').CWTaskTemplate> {
    return request<import('../types/cw').CWTaskTemplate>('/api/method/workshop.api.task_templates.update_field', {
      method: 'POST',
      body: { templateId, fieldId, data: input },
    })
  },

  async removeTaskTemplateField(
    templateId: string,
    fieldId: string,
  ): Promise<import('../types/cw').CWTaskTemplate> {
    return request<import('../types/cw').CWTaskTemplate>('/api/method/workshop.api.task_templates.remove_field', {
      method: 'POST',
      body: { templateId, fieldId },
    })
  },

  async moveTaskTemplateField(
    templateId: string,
    fieldId: string,
    direction: 'up' | 'down',
  ): Promise<import('../types/cw').CWTaskTemplate> {
    return request<import('../types/cw').CWTaskTemplate>('/api/method/workshop.api.task_templates.move_field', {
      method: 'POST',
      body: { templateId, fieldId, direction },
    })
  },

  async listAppointments(params: {
    status?: import('../types/cw').CWAppointmentStatus
    customerId?: string
    vehicleId?: string
    assignedSAUserId?: string
    assignedQCUserId?: string
    assignedTeamId?: string
    slotDate?: string
    paymentStatus?: string
    search?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWAppointment>> {
    return request<ApiListResponse<import('../types/cw').CWAppointment>>(
      `/api/method/workshop.api.appointments.list${buildQuery({
        status: params.status,
        customerId: params.customerId,
        vehicleId: params.vehicleId,
        assignedSAUserId: params.assignedSAUserId,
        assignedQCUserId: params.assignedQCUserId,
        assignedTeamId: params.assignedTeamId,
        slotDate: params.slotDate,
        paymentStatus: params.paymentStatus,
        search: params.search,
        page: params.page,
        pageSize: params.pageSize,
      })}`,
    )
  },

  async getAppointment(id: string): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>(`/api/method/workshop.api.appointments.get${buildQuery({ id })}`)
  },

  async listAppointmentComments(appointmentId: string, page = 1, pageSize = 50): Promise<ApiListResponse<import('../types/cw').CWAppointmentComment>> {
    return request<ApiListResponse<import('../types/cw').CWAppointmentComment>>(
      `/api/method/workshop.api.appointments.comments${buildQuery({ appointmentId, page, pageSize })}`,
    )
  },

  async addAppointmentComment(appointmentId: string, data: { comment: string; mentions?: string[] }): Promise<import('../types/cw').CWAppointmentComment> {
    return request<import('../types/cw').CWAppointmentComment>('/api/method/workshop.api.appointments.add_comment', {
      method: 'POST',
      body: { appointmentId, data },
    })
  },

  async listAppointmentFeedback(appointmentId: string, page = 1, pageSize = 50): Promise<ApiListResponse<import('../types/cw').CWAppointmentFeedback>> {
    return request<ApiListResponse<import('../types/cw').CWAppointmentFeedback>>(
      `/api/method/workshop.api.appointments.feedback${buildQuery({ appointmentId, page, pageSize })}`,
    )
  },

  async addAppointmentFeedback(appointmentId: string, data: Partial<Omit<import('../types/cw').CWAppointmentFeedback, 'id' | 'appointmentId' | 'submittedAt'>>): Promise<import('../types/cw').CWAppointmentFeedback> {
    return request<import('../types/cw').CWAppointmentFeedback>('/api/method/workshop.api.appointments.add_feedback', {
      method: 'POST',
      body: { appointmentId, data },
    })
  },

  async createAppointment(input: {
    customerId: string
    vehicleId: string
    slotDate?: string
    slotTime?: string
    scheduledAt?: string
    concerns?: string
    notes?: string
    status?: import('../types/cw').CWAppointmentStatus
    assignedSAUserId?: string
    assignedQCUserId?: string
    assignedTeamId?: string
    gateEntryId?: string
    paymentStatus?: string
    concernItems?: Array<Record<string, unknown>>
    serviceItems?: Array<Record<string, unknown>>
    inspectionChecks?: import('../types/cw').CWInspectionCheck[]
    vehicleViewChecks?: import('../types/cw').CWInspectionCheck[]
  }): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.appointments.create', {
      method: 'POST',
      body: { data: input },
    })
  },

  async ensureCrmLead(customerId: string, appointmentId?: string): Promise<{ id: string; name: string; email?: string; phone?: string; created: boolean }> {
    return request('/api/method/workshop.api.crm.ensure_lead', {
      method: 'POST',
      body: { data: { customerId, appointmentId } },
    })
  },

  async updateAppointment(
    appointmentId: string,
    input: Partial<{
      customerId: string
      vehicleId: string
      slotDate: string
      slotTime: string
      scheduledAt: string
      concerns: string
      notes: string
      status: import('../types/cw').CWAppointmentStatus
      assignedSAUserId: string
      assignedQCUserId: string
      assignedTeamId: string
      gateEntryId: string
      paymentStatus: string
      concernItems: Array<Record<string, unknown>>
      serviceItems: Array<Record<string, unknown>>
      inspectionChecks: import('../types/cw').CWInspectionCheck[]
      vehicleViewChecks: import('../types/cw').CWInspectionCheck[]
      reason?: string
      changeReason?: string
    }>,
  ): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.appointments.update', {
      method: 'POST',
      body: { id: appointmentId, data: input },
    })
  },

  async transitionAppointment(
    appointmentId: string,
    status: import('../types/cw').CWAppointmentStatus,
    data: Record<string, unknown> = {},
  ): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.appointments.transition', {
      method: 'POST',
      body: { id: appointmentId, status, data },
    })
  },

  async assignAppointmentSa(appointmentId: string, assignedSAUserId: string, reason?: string): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.appointments.assign_sa', {
      method: 'POST',
      body: { appointmentId, assignedSAUserId, data: reason ? { reason } : undefined },
    })
  },

  async setCustomerApproval(
    appointmentId: string,
    input: { status: 'Approved' | 'Rejected'; note?: string; changeReason?: string },
  ): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.appointments.set_customer_approval', {
      method: 'POST',
      body: { appointmentId, ...input },
    })
  },

  async addAppointmentConcern(
    appointmentId: string,
    data: { concernId: string; remark?: string; reason?: string; changeReason?: string },
  ): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.appointments.add_concern', {
      method: 'POST',
      body: { appointmentId, data },
    })
  },

  async updateAppointmentConcern(
    appointmentId: string,
    concernItemId: string,
    data: { remark?: string; serviceIds?: string[]; reason?: string; changeReason?: string },
  ): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.appointments.update_concern', {
      method: 'POST',
      body: { appointmentId, concernItemId, data },
    })
  },

  async removeAppointmentConcern(appointmentId: string, concernItemId: string, reason?: string): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.appointments.remove_concern', {
      method: 'POST',
      body: { appointmentId, concernItemId, data: reason ? { reason } : undefined },
    })
  },

  async addAppointmentService(
    appointmentId: string,
    data: { serviceId: string; remark?: string; addedBySA?: boolean; reason?: string; changeReason?: string },
  ): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.appointments.add_service', {
      method: 'POST',
      body: { appointmentId, data },
    })
  },

  async updateAppointmentService(
    appointmentId: string,
    serviceItemId: string,
    data: { remark?: string; price?: number; serviceIds?: string[]; addedBySA?: boolean; reason?: string; changeReason?: string },
  ): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.appointments.update_service', {
      method: 'POST',
      body: { appointmentId, serviceItemId, data },
    })
  },

  async removeAppointmentService(appointmentId: string, serviceItemId: string, reason?: string): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.appointments.remove_service', {
      method: 'POST',
      body: { appointmentId, serviceItemId, data: reason ? { reason } : undefined },
    })
  },

  async submitAppointmentInspection(input: {
    appointmentId: string
    checks: import('../types/cw').CWInspectionCheck[]
    vehicleViewChecks?: import('../types/cw').CWVehicleViewCheck[]
    actorName?: string
    reason?: string
    changeReason?: string
  }): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.appointments.submit_inspection', {
      method: 'POST',
      body: {
        data: {
          appointmentId: input.appointmentId,
          inspectionChecks: input.checks,
          vehicleViewChecks: input.vehicleViewChecks,
          actorName: input.actorName,
          reason: input.reason,
          changeReason: input.changeReason,
        },
      },
    })
  },

  async guardEntry(input: {
    registrationNo: string
    appointmentId?: string
    intakerType?: import('../types/cw').CWIntakerType
    intakerName?: string
    intakerPhone?: string
    intakerPhotoUrl: string
    odometerKm: number
    meterPhotoUrl: string
    fuelLevel?: string
    drivingLicensePhotoUrl?: string
    vehicleDocuments?: Omit<import('../types/cw').CWGateVehicleDocument, 'id' | 'verifiedByUserId' | 'verifiedAt'>[]
  }): Promise<{ gateEvent: unknown; pendingVehicle: import('../types/cw').CWPendingVehicle }> {
    return request<{ gateEvent: unknown; pendingVehicle: import('../types/cw').CWPendingVehicle }>('/api/method/workshop.api.guard.entry', {
      method: 'POST',
      body: { data: input },
    })
  },

  async guardExitCheck(registrationNo: string): Promise<GuardExitCheckDto> {
    return request<GuardExitCheckDto>(`/api/method/workshop.api.guard.exit_check${buildQuery({ registrationNo })}`)
  },

  async guardExit(input: { registrationNo: string }): Promise<{ allowed: boolean; gateEvent?: unknown; pendingVehicle?: unknown }> {
    return request<{ allowed: boolean; gateEvent?: unknown; pendingVehicle?: unknown }>(
      '/api/method/workshop.api.guard.exit',
      { method: 'POST', body: { data: input } },
    )
  },

  async listPendingVehicles(params: {
    status?: import('../types/cw').CWPendingVehicleStatus
    search?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWPendingVehicle>> {
    return request<ApiListResponse<import('../types/cw').CWPendingVehicle>>(
      `/api/method/workshop.api.intake.pending_vehicles${buildQuery({
        status: params.status,
        search: params.search,
        page: params.page,
        pageSize: params.pageSize,
      })}`,
    )
  },

  async resolvePendingVehicle(
    pendingVehicleId: string,
    input: { customerId: string; vehicleId: string },
  ): Promise<import('../types/cw').CWPendingVehicle> {
    return request<import('../types/cw').CWPendingVehicle>('/api/method/workshop.api.intake.resolve_pending_vehicle', {
      method: 'POST',
      body: { data: { pendingVehicleId, ...input } },
    })
  },

  async setPendingVehicleStatus(
    pendingVehicleId: string,
    status: import('../types/cw').CWPendingVehicleStatus,
  ): Promise<import('../types/cw').CWPendingVehicle> {
    return request<import('../types/cw').CWPendingVehicle>('/api/method/workshop.api.intake.set_pending_vehicle_status', {
      method: 'POST',
      body: { pendingVehicleId, status },
    })
  },

  async listJobs(params: {
    status?: import('../types/cw').CWJobStatus
    registrationNo?: string
    appointmentId?: string
    pendingVehicleId?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWJob>> {
    return request<ApiListResponse<import('../types/cw').CWJob>>(
      `/api/method/workshop.api.jobs.list${buildQuery({
        status: params.status,
        registrationNo: params.registrationNo,
        appointmentId: params.appointmentId,
        pendingVehicleId: params.pendingVehicleId,
        page: params.page,
        pageSize: params.pageSize,
      })}`,
    )
  },

  async getJob(id: string): Promise<{ job: import('../types/cw').CWJob; tasks: import('../types/cw').CWTask[] }> {
    return request<{ job: import('../types/cw').CWJob; tasks: import('../types/cw').CWTask[] }>(
      `/api/method/workshop.api.jobs.get${buildQuery({ id })}`,
    )
  },

  async getAppointmentJobCard(appointmentId: string): Promise<{ appointmentId: string; jobId?: string; appointment: import('../types/cw').CWAppointment; jobs: Array<{ job: import('../types/cw').CWJob; tasks: import('../types/cw').CWTask[] }> }> {
    return request(`/api/method/workshop.api.jobs.appointment_job_card${buildQuery({ appointmentId })}`)
  },

  async getJobCardPreview(name: string): Promise<string> {
    return request<string>(`/api/method/workshop.api.accounting.printing.job_card_preview${buildQuery({ doctype: 'CW Job', name })}`)
  },

  async createJob(input: { registrationNo: string; appointmentId?: string }): Promise<{ job: import('../types/cw').CWJob; tasks: import('../types/cw').CWTask[] }> {
    return request<{ job: import('../types/cw').CWJob; tasks: import('../types/cw').CWTask[] }>('/api/method/workshop.api.jobs.create', {
      method: 'POST',
      body: { data: input },
    })
  },

  async createJobWithTasks(input: Record<string, unknown>): Promise<{ job: import('../types/cw').CWJob; tasks: import('../types/cw').CWTask[] }> {
    return request<{ job: import('../types/cw').CWJob; tasks: import('../types/cw').CWTask[] }>('/api/method/workshop.api.jobs.create_with_tasks', {
      method: 'POST',
      body: { data: input },
    })
  },

  async transitionJob(jobId: string, status: import('../types/cw').CWJobStatus, data: Record<string, unknown> = {}): Promise<import('../types/cw').CWJob> {
    return request<import('../types/cw').CWJob>('/api/method/workshop.api.jobs.transition', {
      method: 'POST',
      body: { id: jobId, status, data },
    })
  },

  async moveJobTask(jobId: string, taskId: string, direction: 'up' | 'down'): Promise<{ job: import('../types/cw').CWJob; tasks: import('../types/cw').CWTask[] }> {
    return request<{ job: import('../types/cw').CWJob; tasks: import('../types/cw').CWTask[] }>(
      '/api/method/workshop.api.jobs.move_task',
      { method: 'POST', body: { jobId, taskId, direction } },
    )
  },

  async initiateTestDrive(jobId: string, input: { driverName: string; driverNid?: string; expectedReturnAt?: string }): Promise<import('../types/cw').CWJob> {
    return request<import('../types/cw').CWJob>('/api/method/workshop.api.jobs.initiate_test_drive', {
      method: 'POST',
      body: { id: jobId, ...input },
    })
  },

  async requestTestDrive(input: { appointmentId: string; jobId?: string; reason: string; plannedRoute?: string; driverName: string; driverNid: string; driverPhotoUrl?: string; expectedReturnAt: string }): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.test_drives.request', { method: 'POST', body: { data: input } })
  },

  async listTestDrives(params: { appointmentId?: string; jobId?: string; status?: string; page?: number; pageSize?: number } = {}): Promise<ApiListResponse<Record<string, unknown>>> {
    return request<ApiListResponse<Record<string, unknown>>>(`/api/method/workshop.api.test_drives.list${buildQuery(params)}`)
  },

  async listServiceOrders(params: { company: string; shopId?: string; appointmentId?: string; status?: string; search?: string; page?: number; pageSize?: number }): Promise<ApiListResponse<Record<string, unknown>>> {
    return request<ApiListResponse<Record<string, unknown>>>(`/api/method/workshop.api.service_orders.list${buildQuery(params)}`)
  },

  async syncAppointmentServiceOrder(appointmentId: string, approve = false): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.service_orders.sync_from_appointment', { method: 'POST', body: { appointmentId, approve } })
  },

  async createServiceOrder(input: Record<string, unknown>): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.service_orders.create_from_appointment', { method: 'POST', body: { data: input } })
  },
  jobCardPrintUrl(name: string): string {
    return apiBaseUrl + '/api/method/workshop.api.accounting.printing.job_card?doctype=CW%20Job&name=' + encodeURIComponent(name)
  },

  appointmentSheetPrintUrl(appointmentId: string): string {
    return `${apiBaseUrl}/api/method/workshop.api.accounting.printing.appointment_sheet?appointment=${encodeURIComponent(appointmentId)}`
  },
  workshopDocumentPrintUrl(doctype: 'Sales Order' | 'Sales Invoice', name: string): string {
    return `${apiBaseUrl}/api/method/workshop.api.accounting.printing.workshop_document?doctype=${encodeURIComponent(doctype)}&name=${encodeURIComponent(name)}`
  },

  async updateServiceOrder(id: string, input: Record<string, unknown>): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.service_orders.update', { method: 'POST', body: { id, data: input } })
  },

  async submitServiceOrder(id: string): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.service_orders.submit', { method: 'POST', body: { id } })
  },
  async prepareServiceOrderSalesOrder(id: string): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.service_orders.prepare_sales_order', { method: 'POST', body: { id } })
  },

  async amendServiceOrder(id: string, reason: string): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.service_orders.amend', { method: 'POST', body: { id, data: { reason } } })
  },

  async cancelServiceOrder(id: string, reason: string): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.service_orders.cancel', { method: 'POST', body: { id, data: { reason } } })
  },

  async createServiceOrderJobScope(id: string): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.service_orders.create_job_scope', { method: 'POST', body: { id } })
  },

  async requestFinancialClearance(input: { appointmentId: string; serviceOrderId?: string; type: string; requestedAmount?: number; outstandingAmount?: number; note?: string; idempotencyKey?: string; resubmit?: boolean }): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.financial_clearances.request', { method: 'POST', body: { data: input } })
  },

  async decideServiceOrder(id: string, decision: 'Approved' | 'Rejected', note?: string): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.service_orders.customer_decision', { method: 'POST', body: { id, decision, data: { note } } })
  },

  async approveTestDrive(id: string, note?: string): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.test_drives.approve', { method: 'POST', body: { id, data: { note } } })
  },

  async rejectTestDrive(id: string, reason: string): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.test_drives.reject', { method: 'POST', body: { id, reason } })
  },

  async cancelTestDrive(id: string, reason: string): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.test_drives.cancel', { method: 'POST', body: { id, reason } })
  },

  async closeTestDrive(id: string, notes?: string): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.test_drives.close', { method: 'POST', body: { id, data: { notes } } })
  },

  async verifyTemporaryGatePass(input: { gatePassId?: string; verificationToken?: string; registrationNo: string }): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.test_drives.verify_pass', { method: 'POST', body: { data: input } })
  },

  async departTestDrive(input: { gatePassId: string; odometerKm: number; meterPhotoUrl: string; fuelLevel?: string; evidenceUrls?: string[] }): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.test_drives.depart', { method: 'POST', body: { data: input } })
  },

  async returnTestDrive(input: { gatePassId: string; odometerKm: number; meterPhotoUrl: string; fuelLevel?: string; evidenceUrls?: string[]; notes?: string }): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.test_drives.return_vehicle', { method: 'POST', body: { data: input } })
  },

  async logTestDriveReturn(jobId: string, data: { returnedAt: string; notes?: string }): Promise<import('../types/cw').CWJob> {
    return request<import('../types/cw').CWJob>('/api/method/workshop.api.jobs.log_test_drive_return', {
      method: 'POST',
      body: { id: jobId, data },
    })
  },

  async approveGatepass(jobId: string, reason: string): Promise<import('../types/cw').CWJob> {
    return request<import('../types/cw').CWJob>('/api/method/workshop.api.jobs.approve_gatepass', {
      method: 'POST',
      body: { id: jobId, reason },
    })
  },

  async listTasks(params: {
    jobId?: string
    status?: import('../types/cw').CWTaskStatus
    assignedTo?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWTask>> {
    return request<ApiListResponse<import('../types/cw').CWTask>>(
      `/api/method/workshop.api.tasks.list${buildQuery({
        jobId: params.jobId,
        status: params.status,
        assignedTo: params.assignedTo,
        page: params.page,
        pageSize: params.pageSize,
      })}`,
    )
  },

  async myTasks(params: {
    status?: import('../types/cw').CWTaskStatus
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWTask>> {
    return request<ApiListResponse<import('../types/cw').CWTask>>(
      `/api/method/workshop.api.tasks.my_tasks${buildQuery(params)}`,
    )
  },

  async getTask(id: string): Promise<import('../types/cw').CWTask> {
    return request<import('../types/cw').CWTask>(`/api/method/workshop.api.tasks.get${buildQuery({ id })}`)
  },

  async myCalendar(params: { startAt: string; endAt: string; assignedTo?: string }): Promise<{ data: import('../types/cw').CWTask[] }> {
    return request<{ data: import('../types/cw').CWTask[] }>(
      `/api/method/workshop.api.tasks.my_calendar${buildQuery(params)}`,
    )
  },

  async listCallRecords(params: {
    appointmentId?: string
    customerId?: string
    direction?: 'inbound' | 'outbound'
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWCallRecord>> {
    return request<ApiListResponse<import('../types/cw').CWCallRecord>>(
      `/api/method/workshop.api.calls.list${buildQuery(params)}`,
    )
  },

  async createCallRecord(input: {
    appointmentId?: string
    customerId?: string
    customerName?: string
    direction: 'inbound' | 'outbound'
    durationSecs?: number
    startedAt?: string
    notes?: string
  }): Promise<import('../types/cw').CWCallRecord> {
    return request<import('../types/cw').CWCallRecord>('/api/method/workshop.api.calls.create', {
      method: 'POST',
      body: { data: input },
    })
  },

  async listReminders(params: {
    appointmentId?: string
    customerId?: string
    status?: import('../types/cw').CWReminderStatus
    type?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWReminder>> {
    return request<ApiListResponse<import('../types/cw').CWReminder>>(
      `/api/method/workshop.api.reminders.list${buildQuery(params)}`,
    )
  },

  async createReminder(input: {
    appointmentId: string
    customerId?: string
    customerName?: string
    vehicleReg?: string
    type?: string
    scheduledAt: string
    message: string
    status?: import('../types/cw').CWReminderStatus
    sentAt?: string
  }): Promise<import('../types/cw').CWReminder> {
    return request<import('../types/cw').CWReminder>('/api/method/workshop.api.reminders.create', {
      method: 'POST',
      body: { data: input },
    })
  },

  async markReminderSent(id: string): Promise<import('../types/cw').CWReminder> {
    return request<import('../types/cw').CWReminder>('/api/method/workshop.api.reminders.mark_sent', {
      method: 'POST',
      body: { id },
    })
  },

  async cancelReminder(id: string): Promise<import('../types/cw').CWReminder> {
    return request<import('../types/cw').CWReminder>('/api/method/workshop.api.reminders.cancel', {
      method: 'POST',
      body: { id },
    })
  },

  async transitionTask(taskId: string, status: import('../types/cw').CWTaskStatus, data: Record<string, unknown> = {}): Promise<import('../types/cw').CWTask> {
    return request<import('../types/cw').CWTask>('/api/method/workshop.api.tasks.transition', {
      method: 'POST',
      body: { id: taskId, status, data },
    })
  },

  async overrideTaskDependency(taskId: string, reason: string): Promise<import('../types/cw').CWTask> {
    return request<import('../types/cw').CWTask>('/api/method/workshop.api.tasks.override_dependency', {
      method: 'POST',
      body: { id: taskId, reason },
    })
  },

  async setTaskSourceConcern(taskId: string, concernId: string | null): Promise<import('../types/cw').CWTask> {
    return request<import('../types/cw').CWTask>('/api/method/workshop.api.tasks.set_source_concern', {
      method: 'POST',
      body: { id: taskId, concernId },
    })
  },

  async submitTaskValues(taskId: string, values: Record<string, unknown>): Promise<import('../types/cw').CWTask> {
    return request<import('../types/cw').CWTask>('/api/method/workshop.api.tasks.submit_values', {
      method: 'POST',
      body: { id: taskId, data: { values } },
    })
  },

  async addTaskComment(taskId: string, message: string): Promise<import('../types/cw').CWTaskComment> {
    return request<import('../types/cw').CWTaskComment>('/api/method/workshop.api.tasks.add_comment', {
      method: 'POST',
      body: { id: taskId, message },
    })
  },

  async uploadTaskAttachment(taskId: string, file: File): Promise<import('../types/cw').CWTaskAttachment> {
    const uploaded = await uploadFile({ file })
    return request<import('../types/cw').CWTaskAttachment>('/api/method/workshop.api.tasks.upload_attachment', {
      method: 'POST',
      body: {
        id: taskId,
        fileId: uploaded.name,
        data: {
          mimeType: file.type,
          sizeBytes: file.size,
        },
      },
    })
  },

  async removeTaskAttachment(attachmentId: string): Promise<{ deleted: boolean }> {
    return request<{ deleted: boolean }>('/api/method/workshop.api.tasks.remove_attachment', {
      method: 'POST',
      body: { attachmentId },
    })
  },

  async availableUsers(params: {
    shopId: string
    roleId: string
    startAt: string
    endAt: string
    page?: number
    pageSize?: number
  }): Promise<ApiListResponse<import('../types/cw').CWUser>> {
    return request<ApiListResponse<import('../types/cw').CWUser>>(
      `/api/method/workshop.api.scheduling.available_users${buildQuery(params)}`,
    )
  },

  async availableBays(params: {
    shopId: string
    startAt: string
    endAt: string
    page?: number
    pageSize?: number
  }): Promise<ApiListResponse<import('../types/cw').CWBay>> {
    return request<ApiListResponse<import('../types/cw').CWBay>>(
      `/api/method/workshop.api.scheduling.available_bays${buildQuery(params)}`,
    )
  },

  async assignQc(appointmentId: string, qcUserId: string): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.qc.assign', {
      method: 'POST',
      body: { appointmentId, qcUserId },
    })
  },

  async qcApprove(
    appointmentId: string,
    data: { items: Array<{ itemId: string; itemType: string; status: string; note?: string }> },
  ): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.qc.approve', {
      method: 'POST',
      body: { appointmentId, data },
    })
  },

  async qcReject(
    appointmentId: string,
    data: {
      rejectionNote: string
      items: Array<{ itemId: string; itemType: string; status: string; note?: string }>
    },
  ): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.qc.reject', {
      method: 'POST',
      body: { appointmentId, data },
    })
  },

  async confirmPayment(appointmentId: string, data: { actorName: string }): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.release.confirm_payment', {
      method: 'POST',
      body: { appointmentId, data },
    })
  },

  async releaseVehicle(appointmentId: string): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.release.release_vehicle', {
      method: 'POST',
      body: { appointmentId },
    })
  },

  async assignConcernDiagnosis(input: {
    appointmentId: string
    concernItemId: string
    seUserId: string
    bayId?: string
    startAt?: string
    endAt?: string
    reason?: string
  }): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.execution.assign_concern_diagnosis', {
      method: 'POST',
      body: input,
    })
  },

  async assignConcernTechnicians(input: {
    appointmentId: string
    concernItemId: string
    technicianUserIds: string[]
    assignmentRemark?: string
    reason?: string
  }): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.execution.assign_concern_technicians', {
      method: 'POST',
      body: input,
    })
  },

  async setConcernWorkStatus(input: {
    appointmentId: string
    concernItemId: string
    status: import('../types/cw').CWConcernWorkStatus
  }): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.execution.transition_concern', {
      method: 'POST',
      body: input,
    })
  },

  async setServiceWorkStatus(input: {
    appointmentId: string
    serviceItemId: string
    status: import('../types/cw').CWServiceWorkStatus
  }): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.execution.transition_service', {
      method: 'POST',
      body: input,
    })
  },

  async assignServiceSE(input: {
    appointmentId: string
    serviceItemId: string
    seUserId: string
    bayId?: string
    startAt?: string
    endAt?: string
    reason?: string
  }): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.execution.assign_service_se', {
      method: 'POST',
      body: input,
    })
  },

  async assignServiceTechnicians(input: {
    appointmentId: string
    serviceItemId: string
    technicianUserIds: string[]
    assignmentRemark?: string
    reason?: string
  }): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.execution.assign_service_technicians', {
      method: 'POST',
      body: input,
    })
  },

  async assignStageSchedule(input: {
    appointmentId: string
    serviceItemId: string
    stageItemId: string
    bayId: string
    teamId?: string
    seUserId?: string
    startAt: string
    endAt: string
    reason?: string
  }): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.execution.assign_stage_schedule', {
      method: 'POST',
      body: input,
    })
  },

  async setStageWorkStatus(input: {
    appointmentId: string
    serviceItemId: string
    stageItemId: string
    status: import('../types/cw').CWStageWorkStatus
  }): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.execution.transition_stage', {
      method: 'POST',
      body: input,
    })
  },

  async assignStageTechnicians(input: {
    appointmentId: string
    serviceItemId: string
    stageItemId: string
    technicianUserIds: string[]
    assignmentRemark?: string
    reason?: string
  }): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.execution.assign_stage_technicians', {
      method: 'POST',
      body: input,
    })
  },

  async submitInspectionComplete(input: {
    appointmentId: string
    actorName: string
  }): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.execution.submit_diagnosis_complete', {
      method: 'POST',
      body: input,
    })
  },

  async submitServiceComplete(input: {
    appointmentId: string
    actorName: string
  }): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.execution.submit_service_complete', {
      method: 'POST',
      body: input,
    })
  },

  async startTechnicianTimer(input: Record<string, unknown>): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.execution.timer_start', {
      method: 'POST',
      body: input,
    })
  },

  async pauseTechnicianTimer(input: Record<string, unknown>): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.execution.timer_pause', {
      method: 'POST',
      body: input,
    })
  },

  async resumeTechnicianTimer(input: Record<string, unknown>): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.execution.timer_resume', {
      method: 'POST',
      body: input,
    })
  },

  async completeTechnicianTimer(input: Record<string, unknown>): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.execution.timer_complete', {
      method: 'POST',
      body: input,
    })
  },

  async listHistoryVehicle(params: {
    registrationNo?: string
    vehicleId?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<{ job: import('../types/cw').CWJob; tasks: import('../types/cw').CWTask[] }>> {
    return request<ApiListResponse<{ job: import('../types/cw').CWJob; tasks: import('../types/cw').CWTask[] }>>(
      `/api/method/workshop.api.history.vehicle${buildQuery(params)}`,
    )
  },

  async listHistoryEmployee(params: {
    userId?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<import('../types/cw').CWTask> & { meta: { completed?: number } }> {
    return request<ApiListResponse<import('../types/cw').CWTask> & { meta: { completed?: number } }>(
      `/api/method/workshop.api.history.employee${buildQuery(params)}`,
    )
  },

  async getAdminSummary(): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/api/method/workshop.api.reports.admin_summary')
  },

  async getTechnicianPerformance(params: { fromDate?: string; toDate?: string; userId?: string } = {}): Promise<{ data: Array<{ userId: string; fullName: string; completed: number; standardMinutes: number; activeMinutes: number; varianceMinutes: number; efficiencyPercent: number | null; unstandardized: number }>; policy: { informationalOnly: boolean } }> {
    return request(`/api/method/workshop.api.reports.technician_performance${buildQuery(params)}`)
  },

  async getWorkforceMetrics(params: { fromDate?: string; toDate?: string } = {}): Promise<Record<string, unknown>> {
    return request(`/api/method/workshop.api.reports.workforce_metrics${buildQuery(params)}`)
  },

  async getFinancialSnapshot(params: { fromDate?: string; toDate?: string } = {}): Promise<Record<string, unknown>> {
    return request(`/api/method/workshop.api.reports.financial_snapshot${buildQuery(params)}`)
  },

  async getAppointmentActivityReport(params: { fromDate?: string; toDate?: string; search?: string; page?: number; pageSize?: number } = {}): Promise<{ data: Array<Record<string, unknown>>; meta: { page: number; pageSize: number; total: number }; summary: Record<string, unknown> }> {
    return request(`/api/method/workshop.api.reports.appointment_activity_report${buildQuery(params)}`)
  },
  async getEmployeeWorkloadReport(params: { fromDate?: string; toDate?: string; search?: string; page?: number; pageSize?: number } = {}): Promise<{ data: Array<Record<string, unknown>>; meta: { page: number; pageSize: number; total: number }; summary: Record<string, unknown> }> {
    return request(`/api/method/workshop.api.reports.employee_workload_report${buildQuery(params)}`)
  },

  async getEmployeeWorkloadDetail(params: { employeeId?: string; userId?: string; fromDate?: string; toDate?: string } = {}): Promise<{ employee: Record<string, unknown>; journey: Array<Record<string, unknown>>; summary: Record<string, unknown> }> {
    return request(`/api/method/workshop.api.reports.employee_workload_detail${buildQuery(params)}`)
  },

  /** Official server-rendered PDF, preserving the authenticated company context. */
  reportPrintUrl(report: 'overview' | 'sales' | 'satisfaction' | 'people' | 'appointments' | 'audit', params: { fromDate?: string; toDate?: string } = {}): string {
    return `${apiBaseUrl}/api/method/workshop.api.reports.print_report${buildQuery({ report, ...params })}`
  },

  async getF1Report(params: {
    shopId?: string
    userId?: string
    vehicleId?: string
    page?: number
    pageSize?: number
  } = {}): Promise<{ summary: Record<string, unknown>; data: unknown[]; meta: Record<string, unknown> }> {
    return request<{ summary: Record<string, unknown>; data: unknown[]; meta: Record<string, unknown> }>(
      `/api/method/workshop.api.reports.f1${buildQuery(params)}`,
    )
  },

  async flagF1Return(input: { originalTaskId: string; userId: string; reason: string }): Promise<unknown> {
    return request<unknown>('/api/method/workshop.api.reports.flag_f1_return', {
      method: 'POST',
      body: { data: input },
    })
  },

  async listNotifications(params: {
    unreadOnly?: boolean
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<unknown>> {
    return request<ApiListResponse<unknown>>(
      `/api/method/workshop.api.notifications.list${buildQuery(params)}`,
      { silent: true, cache: false },
    )
  },

  async markNotificationRead(id: string): Promise<{ id: string; read: boolean }> {
    return request<{ id: string; read: boolean }>('/api/method/workshop.api.notifications.mark_read', {
      method: 'POST',
      body: { id },
    })
  },

  async listAudit(params: {
    actor?: string
    action?: string
    referenceDoctype?: string
    referenceName?: string
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<unknown>> {
    return request<ApiListResponse<unknown>>(
      `/api/method/workshop.api.audit.list${buildQuery(params)}`,
    )
  },


  async listParts(params: { status?: import('../types/cw').CWPartStatus; search?: string; category?: string; brand?: string; fitment?: string; page?: number; pageSize?: number } = {}): Promise<ApiListResponse<import('../types/cw').CWPart>> {
    return request<ApiListResponse<import('../types/cw').CWPart>>(`/api/method/workshop.api.parts.list${buildQuery(params)}`)
  },

  async listInventory(params: { company?: string; page?: number; pageSize?: number; search?: string; itemCode?: string; partId?: string; warehouse?: string; status?: import('../types/inventoryWorkflow').InventoryStockStatus; category?: string; brand?: string } = {}): Promise<import('../types/inventoryWorkflow').InventoryListResponse> {
    return request<import('../types/inventoryWorkflow').InventoryListResponse>(`/api/method/workshop.api.parts.inventory${buildQuery(params)}`)
  },

  async getInventoryDetail(params: { company?: string; partId?: string; itemCode?: string; warehouseId?: string }): Promise<import('../types/inventoryWorkflow').InventoryDetailResponse> {
    return request<import('../types/inventoryWorkflow').InventoryDetailResponse>(`/api/method/workshop.api.parts.inventory_detail${buildQuery(params)}`)
  },

  async updateInventoryDetails(input: import('../types/inventoryWorkflow').UpdateInventoryInput): Promise<import('../types/cw').CWPart> {
    return request<import('../types/cw').CWPart>('/api/method/workshop.api.parts.inventory_update', { method: 'POST', body: { data: input } })
  },

  async adjustStock(input: import('../types/inventoryWorkflow').AdjustStockInput): Promise<import('../types/inventoryWorkflow').AdjustStockResponse> {
    return request<import('../types/inventoryWorkflow').AdjustStockResponse>('/api/method/workshop.api.parts.adjust_stock', { method: 'POST', body: { data: input } })
  },

  async createStockRequisition(input: import('../types/inventoryWorkflow').StockRequisitionInput): Promise<import('../types/inventoryWorkflow').StockRequisitionResponse> {
    return request<import('../types/inventoryWorkflow').StockRequisitionResponse>('/api/method/workshop.api.parts.create_stock_requisition', { method: 'POST', body: { data: input } })
  },

  stockEntryPrintUrl(id: string): string {
    return `${apiBaseUrl}/api/method/workshop.api.parts.stock_entry_print${buildQuery({ id })}`
  },

  async getPart(id: string): Promise<import('../types/cw').CWPart> {
    return request<import('../types/cw').CWPart>(`/api/method/workshop.api.parts.get${buildQuery({ id })}`)
  },

  async createPart(input: Partial<import('../types/cw').CWPart> & { name: string; partNumber: string }): Promise<import('../types/cw').CWPart> {
    return request<import('../types/cw').CWPart>('/api/method/workshop.api.parts.create', { method: 'POST', body: { data: input } })
  },

  async updatePart(id: string, input: Partial<import('../types/cw').CWPart>): Promise<import('../types/cw').CWPart> {
    return request<import('../types/cw').CWPart>('/api/method/workshop.api.parts.update', { method: 'POST', body: { data: { id, ...input } } })
  },

  async setPartStatus(id: string, status: import('../types/cw').CWPartStatus): Promise<import('../types/cw').CWPart> {
    return request<import('../types/cw').CWPart>('/api/method/workshop.api.parts.set_status', { method: 'POST', body: { data: { id, status } } })
  },

  async getPartStock(partId: string): Promise<{ partId: string; onHand: number; reserved: number; wip: number; atp: number; units: import('../types/cw').CWPartStockUnit[] }> {
    return request(`/api/method/workshop.api.parts.stock${buildQuery({ partId })}`)
  },

  async lowStockAlerts(limit = 10): Promise<{ count: number; items: Array<{ id: string; name: string; partNumber: string; reorderLevel: number; stockCount: number; remaining: number; vendorName?: string | null }> }> {
    return request(`/api/method/workshop.api.parts.low_stock_alerts${buildQuery({ limit })}`)
  },

  async slowMovers(daysThreshold = 90, limit = 10): Promise<{ items: Array<{ id: string; name: string; partNumber?: string; stockCount: number; daysInStock: number; lastMovementDate: string }> }> {
    return request(`/api/method/workshop.api.parts.slow_movers${buildQuery({ daysThreshold, limit })}`)
  },

  async vendorMatrix(partId: string): Promise<{ partId: string; partName: string; vendors: Array<{ vendorId: string; vendorName: string; sourcingType: import('../types/cw').CWPricingSourcingType; unitPrice: number; currency: 'BDT' | 'USD' | 'EUR'; leadTimeDays: number; qualityRating: number; preferred: boolean; moq?: number }> }> {
    return request(`/api/method/workshop.api.parts.vendor_matrix${buildQuery({ partId })}`)
  },

  async listVendors(params: { page?: number; pageSize?: number; status?: import('../types/cw').CWVendorStatus; sourcingType?: import('../types/cw').CWVendorSourcingType; search?: string } = {}): Promise<ApiListResponse<import('../types/cw').CWVendor>> {
    return request<ApiListResponse<import('../types/cw').CWVendor>>(`/api/method/workshop.api.vendors.list${buildQuery(params)}`)
  },

  async createVendor(input: Partial<import('../types/cw').CWVendor> & { name: string; code: string; sourcingType: import('../types/cw').CWVendorSourcingType }): Promise<import('../types/cw').CWVendor> {
    return request<import('../types/cw').CWVendor>('/api/method/workshop.api.vendors.create', { method: 'POST', body: { data: input } })
  },

  async updateVendor(id: string, input: Partial<import('../types/cw').CWVendor>): Promise<import('../types/cw').CWVendor> {
    return request<import('../types/cw').CWVendor>('/api/method/workshop.api.vendors.update', { method: 'POST', body: { data: { id, ...input } } })
  },

  async listVendorPartPrices(params: { partId?: string; vendorId?: string; page?: number; pageSize?: number } = {}): Promise<ApiListResponse<import('../types/cw').CWVendorPartPrice>> {
    return request<ApiListResponse<import('../types/cw').CWVendorPartPrice>>(`/api/method/workshop.api.vendor_part_prices.list${buildQuery(params)}`)
  },

  async upsertVendorPartPrice(input: Omit<import('../types/cw').CWVendorPartPrice, 'id' | 'lastUpdated'>): Promise<import('../types/cw').CWVendorPartPrice> {
    return request<import('../types/cw').CWVendorPartPrice>('/api/method/workshop.api.vendor_part_prices.upsert', { method: 'POST', body: { data: input } })
  },

  async createEstimateLine(input: {
    appointmentId: string
    concernItemId?: string
    partRequestId?: string
    description: string
    partId?: string
    partNumber?: string
    partName?: string
    quantity?: number
    mediaUrls?: string[]
  }): Promise<import('../types/cw').CWEstimateLine> {
    return request<import('../types/cw').CWEstimateLine>('/api/method/workshop.api.estimate_lines.create', { method: 'POST', body: input })
  },

  async getPartRequest(id: string): Promise<import('../types/cw').CWPartRequest> {
    return request<import('../types/cw').CWPartRequest>(`/api/method/workshop.api.part_requests.get${buildQuery({ id })}`)
  },

  async approveEstimateLine(id: string): Promise<import('../types/cw').CWEstimateLine> {
    return request<import('../types/cw').CWEstimateLine>('/api/method/workshop.api.estimate_lines.approve', { method: 'POST', body: { data: { id } } })
  },

  async listEstimateLines(params: { appointmentId?: string; status?: import('../types/cw').CWEstimateLineStatus; page?: number; pageSize?: number } = {}): Promise<ApiListResponse<LiveEstimateLine>> {
    return request<ApiListResponse<LiveEstimateLine>>(`/api/method/workshop.api.estimate_lines.list${buildQuery(params)}`)
  },

  async identifyEstimateLine(id: string, input: { partId: string }): Promise<import('../types/cw').CWEstimateLine> {
    return request<import('../types/cw').CWEstimateLine>('/api/method/workshop.api.estimate_lines.identify', { method: 'POST', body: { data: { id, ...input } } })
  },

  async priceEstimateLine(id: string, input: Partial<import('../types/cw').CWEstimateLine>): Promise<import('../types/cw').CWEstimateLine> {
    return request<import('../types/cw').CWEstimateLine>('/api/method/workshop.api.estimate_lines.price', { method: 'POST', body: { data: { id, ...input } } })
  },

  async submitEstimateLines(appointmentId: string, lineIds: string[]): Promise<{ submitted: number; lockedAt: string; lines: Array<{ id: string; status: import('../types/cw').CWEstimateLineStatus; sellPrice?: number }>; customerQuotation?: CustomerQuotation | null }> {
    return request('/api/method/workshop.api.estimate_lines.submit', { method: 'POST', body: { data: { appointmentId, lineIds } } })
  },

  async getCustomerQuotation(id: string): Promise<CustomerQuotation> {
    return request<CustomerQuotation>(`/api/method/workshop.api.customer_quotations.get${buildQuery({ id })}`)
  },

  async listCustomerQuotations(params: { appointmentId?: string; partRequestId?: string; page?: number; pageSize?: number } = {}): Promise<ApiListResponse<CustomerQuotation>> {
    return request<ApiListResponse<CustomerQuotation>>(`/api/method/workshop.api.customer_quotations.list${buildQuery(params)}`)
  },

  async createCustomerQuotation(input: { appointmentId: string; lineIds: string[] }): Promise<CustomerQuotation> {
    return request<CustomerQuotation>('/api/method/workshop.api.customer_quotations.create', { method: 'POST', body: input })
  },

  async createCustomerQuotationFromRequest(input: {
    partRequestId: string
    lines: Array<{ partRequestId: string; partName: string; partNumber?: string; quantity: number; rate: number; deliveryDate?: string }>
    currency?: string
    validTill?: string
    terms?: string
    procurementCaseId?: string
  }): Promise<CustomerQuotation> {
    return request<CustomerQuotation>('/api/method/workshop.api.customer_quotations.create_from_request', { method: 'POST', body: input })
  },

  async updateCustomerQuotation(input: {
    id: string
    lines?: Array<{ partRequestId: string; partName: string; quantity: number; rate: number; deliveryDate?: string }>
    validTill?: string
    terms?: string
    reason?: string
  }): Promise<CustomerQuotation> {
    return request<CustomerQuotation>('/api/method/workshop.api.customer_quotations.update', { method: 'POST', body: input })
  },

  async setCustomerQuotationDecision(id: string, status: 'Pending' | 'Approved' | 'Rejected', note?: string): Promise<CustomerQuotation> {
    return request<CustomerQuotation>('/api/method/workshop.api.customer_quotations.set_decision', { method: 'POST', body: { id, status, note } })
  },

  async resolveEstimateFulfillment(id: string, decision: 'accept' | 'reject' | 'return', reason = '', evidenceUrls: string[] = []): Promise<import('../types/cw').CWEstimateLine> {
    return request('/api/method/workshop.api.estimate_lines.resolve_fulfillment', { method: 'POST', body: { data: { id, decision, reason, evidenceUrls } } })
  },

  async listPurchaseOrders(params: { status?: import('../types/cw').CWPurchaseOrderStatus; vendorId?: string; page?: number; pageSize?: number } = {}): Promise<ApiListResponse<import('../types/cw').CWPurchaseOrder>> {
    return request<ApiListResponse<import('../types/cw').CWPurchaseOrder>>(`/api/method/workshop.api.purchase_orders.list${buildQuery(params)}`)
  },

  async createPurchaseOrder(input: { vendorId: string; currency: 'BDT' | 'USD' | 'EUR'; sourcingType: import('../types/cw').CWVendorSourcingType; expectedArrivalDate: string; advanceRequired?: boolean; createdByUserId?: string; lines: Array<{ partId: string; quantity: number; unitPrice: number; discount?: number; estimateLineId?: string }> }): Promise<import('../types/cw').CWPurchaseOrder> {
    return request<import('../types/cw').CWPurchaseOrder>('/api/method/workshop.api.purchase_orders.create', { method: 'POST', body: { data: input } })
  },

  async updatePurchaseOrder(id: string, input: { vendorId?: string; currency?: 'BDT' | 'USD' | 'EUR'; sourcingType?: import('../types/cw').CWVendorSourcingType; expectedArrivalDate?: string; advanceRequired?: boolean; lines?: Array<{ partId: string; quantity: number; unitPrice: number; discount?: number }> }): Promise<import('../types/cw').CWPurchaseOrder> {
    return request<import('../types/cw').CWPurchaseOrder>('/api/method/workshop.api.purchase_orders.update', { method: 'POST', body: { data: { id, ...input } } })
  },

  async submitPurchaseOrder(id: string): Promise<import('../types/cw').CWPurchaseOrder> {
    return request<import('../types/cw').CWPurchaseOrder>('/api/method/workshop.api.purchase_orders.submit', { method: 'POST', body: { data: { id } } })
  },

  async confirmPurchaseOrderAdvance(id: string): Promise<import('../types/cw').CWPurchaseOrder> {
    return request<import('../types/cw').CWPurchaseOrder>('/api/method/workshop.api.purchase_orders.confirm_advance', { method: 'POST', body: { data: { id } } })
  },

  async approvePurchaseOrder(id: string): Promise<import('../types/cw').CWPurchaseOrder> {
    return request<import('../types/cw').CWPurchaseOrder>('/api/method/workshop.api.purchase_orders.approve', { method: 'POST', body: { data: { id } } })
  },

  async rejectPurchaseOrder(id: string, reason: string): Promise<import('../types/cw').CWPurchaseOrder> {
    return request<import('../types/cw').CWPurchaseOrder>('/api/method/workshop.api.purchase_orders.reject', { method: 'POST', body: { data: { id, reason } } })
  },

  async cancelPurchaseOrder(id: string): Promise<import('../types/cw').CWPurchaseOrder> {
    return request<import('../types/cw').CWPurchaseOrder>('/api/method/workshop.api.purchase_orders.cancel', { method: 'POST', body: { data: { id } } })
  },

  async createGRN(poId: string, input: { lines: Array<{ poLineId: string; partId: string; receivedQty: number; acceptedQty: number; rejectedQty: number; sellPrice: number; condition: import('../types/cw').CWGRNLineCondition; notes?: string }>; notes?: string; discrepancyNotes?: string }): Promise<import('../types/cw').CWGoodsReceiptNote & { poStatus: import('../types/cw').CWPurchaseOrderStatus; stockBooked: number }> {
    return request('/api/method/workshop.api.purchase_orders.grn', { method: 'POST', body: { data: { id: poId, ...input } } })
  },

  async listRequisitions(params: { status?: import('../types/cw').CWRequisitionStatus; appointmentId?: string; page?: number; pageSize?: number } = {}): Promise<ApiListResponse<import('../types/cw').CWRequisition>> {
    return request<ApiListResponse<import('../types/cw').CWRequisition>>(`/api/method/workshop.api.requisitions.list${buildQuery(params)}`)
  },

  async createRequisition(input: { appointmentId: string; urgencyNote?: string; lines: Array<{ partId: string; quantity: number }> }): Promise<import('../types/cw').CWRequisition> {
    return request<import('../types/cw').CWRequisition>('/api/method/workshop.api.requisitions.create', { method: 'POST', body: { data: input } })
  },

  async acknowledgeRequisition(id: string): Promise<import('../types/cw').CWRequisition> {
    return request<import('../types/cw').CWRequisition>('/api/method/workshop.api.requisitions.acknowledge', { method: 'POST', body: { data: { id } } })
  },

  async pickRequisition(id: string, lines: Array<{ lineId: string; ready: boolean; reason?: string }>): Promise<import('../types/cw').CWRequisition> {
    return request<import('../types/cw').CWRequisition>('/api/method/workshop.api.requisitions.pick', { method: 'POST', body: { data: { id, lines } } })
  },

  async collectRequisition(id: string, input: { signatureUrl?: string; photoUrls?: string[] }): Promise<import('../types/cw').CWRequisition> {
    return request<import('../types/cw').CWRequisition>('/api/method/workshop.api.requisitions.collect', { method: 'POST', body: { data: { id, ...input } } })
  },

  async receiveRequisition(id: string, input: { signatureUrl?: string; photoUrls?: string[] }): Promise<import('../types/cw').CWRequisition> {
    return request<import('../types/cw').CWRequisition>('/api/method/workshop.api.requisitions.receive', { method: 'POST', body: { data: { id, ...input } } })
  },

  async listStockUnits(params: { partId?: string; status?: import('../types/cw').CWStockUnitStatus; appointmentId?: string; page?: number; pageSize?: number } = {}): Promise<ApiListResponse<import('../types/cw').CWPartStockUnit>> {
    return request<ApiListResponse<import('../types/cw').CWPartStockUnit>>(`/api/method/workshop.api.stock_units.list${buildQuery(params)}`)
  },

  async reassignStockUnit(id: string, input: { fromAppointmentId?: string; toAppointmentId: string; reason: string }): Promise<{ stockUnitId: string; reassigned: boolean; auditEntry: unknown; blockedAppointment?: string; notifiedSA: boolean }> {
    return request('/api/method/workshop.api.stock_units.reassign', { method: 'POST', body: { data: { id, ...input } } })
  },

  async listPartReturns(params: { status?: import('../types/cw').CWReturnStatus; appointmentId?: string; page?: number; pageSize?: number } = {}): Promise<ApiListResponse<import('../types/cw').CWPartReturn>> {
    return request<ApiListResponse<import('../types/cw').CWPartReturn>>(`/api/method/workshop.api.returns.list${buildQuery(params)}`)
  },

  async createPartReturn(input: { requisitionId: string; requisitionLineId: string; reasonCode: import('../types/cw').CWReturnReasonCode; photoUrl?: string; returnProofUrl?: string; stockUnitId?: string }): Promise<import('../types/cw').CWPartReturn> {
    return request<import('../types/cw').CWPartReturn>('/api/method/workshop.api.returns.create', { method: 'POST', body: { data: input } })
  },

  async receivePartReturn(id: string, input: { receiveProofUrl?: string }): Promise<import('../types/cw').CWPartReturn> {
    return request<import('../types/cw').CWPartReturn>('/api/method/workshop.api.returns.receive', { method: 'POST', body: { data: { id, ...input } } })
  },

  async dispositionPartReturn(id: string, input: { disposition: import('../types/cw').CWReturnDisposition }): Promise<import('../types/cw').CWPartReturn & { vendorClaim?: import('../types/cw').CWVendorClaim; vendorRatingReduced?: boolean; newRating?: number; appointmentReBlocked?: boolean }> {
    return request('/api/method/workshop.api.returns.disposition', { method: 'POST', body: { data: { id, ...input } } })
  },

  async invoiceAppointment(appointmentId: string): Promise<{ appointmentId: string; invoice: { partsConsumed: number; stockTransitions: Array<{ stockUnitId: string; from: string; to: string }>; cogsRecognized: number; advanceNetted: number; requisitionsClosed: string[] } }> {
    return request('/api/method/workshop.api.appointments.invoice', { method: 'POST', body: { data: { appointmentId } } })
  },

  async sendWhatsapp(input: {
    appointmentId: string
    direction: 'outbound' | 'inbound'
    message: string
  }): Promise<unknown> {
    return request<unknown>('/api/method/workshop.api.communications.send_whatsapp', {
      method: 'POST',
      body: input,
    })
  },

  async listWhatsapp(params: {
    appointmentId?: string
    direction?: 'outbound' | 'inbound'
    page?: number
    pageSize?: number
  } = {}): Promise<ApiListResponse<unknown>> {
    return request<ApiListResponse<unknown>>(
      `/api/method/workshop.api.communications.whatsapp_list${buildQuery(params)}`,
    )
  },

  // ── Part Requests ─────────────────────────────────────────────────────────────

  async listPartRequests(params: { appointmentId?: string; status?: import('../types/cw').CWPartRequestStatus; page?: number; pageSize?: number } = {}): Promise<ApiListResponse<import('../types/cw').CWPartRequest>> {
    return request<ApiListResponse<import('../types/cw').CWPartRequest>>(`/api/method/workshop.api.part_requests.list${buildQuery(params)}`)
  },

  async createPartRequest(input: {
    appointmentId: string
    concernItemId?: string
    partName: string
    partNumber?: string
    quantity?: number
    requestedBy: string
  }): Promise<import('../types/cw').CWPartRequest> {
    return request<import('../types/cw').CWPartRequest>('/api/method/workshop.api.part_requests.create', {
      method: 'POST',
      body: { data: input },
    })
  },

  async labelPartRequest(id: string, input: {
    partNumber: string
    price: number
    quantity: number
    deliveryDate?: string
    labeledBy: string
    status?: import('../types/cw').CWPartRequestStatus
  }): Promise<import('../types/cw').CWPartRequest> {
    console.log('[API.labelPartRequest] CALL', id.slice(-6), 'status:', input.status ?? '(none→Labeled)', new Error().stack?.split('\n').slice(1,4).join(' ← '))
    const result = await request<import('../types/cw').CWPartRequest>('/api/method/workshop.api.part_requests.label', {
      method: 'POST',
      body: { data: { id, ...input } },
    })
    console.log('[API.labelPartRequest] DONE', id.slice(-6), 'returned status:', result.status)
    return result
  },

  async setPartRequestStatus(id: string, status: import('../types/cw').CWPartRequestStatus): Promise<import('../types/cw').CWPartRequest> {
    return request<import('../types/cw').CWPartRequest>('/api/method/workshop.api.part_requests.set_status', {
      method: 'POST',
      body: { data: { id, status } },
    })
  },

  async savePartRequestTriage(id: string, input: {
    disposition: import('../types/procurementWorkflow').PartDisposition
    partName?: string
    partNumber?: string
    partId?: string
    price?: number
    includeInProcurement?: boolean
    localVendorName?: string
    localPrice?: number
    localQuantity?: number
    localDeliveryDays?: number
    foreignNote?: string
    stockAvailable?: number
    note?: string
  }): Promise<import('../types/procurementWorkflow').LivePartRequest> {
    return request<import('../types/procurementWorkflow').LivePartRequest>('/api/method/workshop.api.part_requests.save_triage', {
      method: 'POST',
      body: { id, data: input },
    })
  },

  async setPartRequestCustomerApproval(id: string, input: { status: 'Pending' | 'Approved' | 'Rejected'; note?: string }): Promise<import('../types/procurementWorkflow').LivePartRequest> {
    return request<import('../types/procurementWorkflow').LivePartRequest>('/api/method/workshop.api.part_requests.set_customer_approval', {
      method: 'POST',
      body: { id, data: input },
    })
  },

  async createMasterDataRequest(input: { targetDoctype: string; targetField: string; requestedValue: string; company?: string; sourceRoute?: string; context?: Record<string, unknown> }): Promise<CWMasterDataRequest> {
    return request<CWMasterDataRequest>('/api/method/workshop.api.master_data_requests.create', { method: 'POST', body: { data: input } })
  },
  async ensureProvisionalItemRequest(id: string): Promise<CWMasterDataRequest> {
    return request<CWMasterDataRequest>('/api/method/workshop.api.master_data_requests.ensure_provisional_item', { method: 'POST', body: { data: { id } } })
  },
  async listMasterDataRequests(params: { company?: string; status?: string; requestType?: string; mine?: boolean; search?: string; page?: number; pageSize?: number } = {}): Promise<ApiListResponse<CWMasterDataRequest>> {
    return request<ApiListResponse<CWMasterDataRequest>>(`/api/method/workshop.api.master_data_requests.list${buildQuery(params)}`)
  },
  async acceptMasterDataRequest(id: string, note?: string): Promise<CWMasterDataRequest> {
    return request<CWMasterDataRequest>('/api/method/workshop.api.master_data_requests.accept', { method: 'POST', body: { data: { id, note } } })
  },
  async requestAccountsForMasterDataRequest(id: string, note?: string): Promise<CWMasterDataRequest> {
    return request<CWMasterDataRequest>('/api/method/workshop.api.master_data_requests.request_accounts', { method: 'POST', body: { data: { id, note } } })
  },
  async masterDataRequestFields(doctype: string): Promise<{ data: Array<{ fieldname: string; label: string; fieldtype: string; options?: string | null; choices?: string[]; required: boolean; default?: unknown }> }> {
    return request(`/api/method/workshop.api.master_data_requests.fields${buildQuery({ doctype })}`)
  },
  async approveMasterDataRequest(id: string, note?: string, categoryId?: string, requestedValue?: string, fieldValues?: Record<string, unknown>): Promise<CWMasterDataRequest> {
    return request<CWMasterDataRequest>('/api/method/workshop.api.master_data_requests.approve', { method: 'POST', body: { data: { id, note, categoryId, requestedValue, fieldValues } } })
  },
  async rejectMasterDataRequest(id: string, note?: string): Promise<CWMasterDataRequest> {
    return request<CWMasterDataRequest>('/api/method/workshop.api.master_data_requests.reject', { method: 'POST', body: { data: { id, note } } })
  },
  async updateMasterDataRequest(id: string, input: { requestedValue: string; targetField: string }): Promise<CWMasterDataRequest> {
    return request<CWMasterDataRequest>('/api/method/workshop.api.master_data_requests.update', { method: 'POST', body: { data: { id, ...input } } })
  },
  async linkMasterDataRequestToAppointment(requestId: string, appointmentId: string): Promise<import('../types/cw').CWAppointment> {
    return request<import('../types/cw').CWAppointment>('/api/method/workshop.api.master_data_requests.link_to_appointment', { method: 'POST', body: { data: { id: requestId, appointmentId } } })
  },

  // Native Workshop Builder finance workspaces. These use the same audited,
  // company-scoped accounting APIs as the ERP workspace without redirecting
  // the operator to another frontend.
  async accountingDashboard(company?: string): Promise<{ counts: Record<string, number>; attention?: Array<{ id: string; title: string; count: number; route: string; severity?: string; description?: string }> }> {
    return request(`/api/method/workshop.api.accounting.dashboard${buildQuery({ company })}`)
  },
  async procurementInbox(company?: string): Promise<{ data: Array<{ id: string; case?: Record<string, unknown>; title?: string; stage?: string; status?: string; owner?: string; updatedAt?: string; checklist?: Array<{ label?: string; ready?: boolean }> }>; meta?: { total?: number } }> {
    return request(`/api/method/workshop.api.accounting.procurement_cases.inbox${buildQuery({ company, pageSize: 100 })}`)
  },
  async procurementCases(company?: string): Promise<ApiListResponse<{ id: string; title?: string; stage?: string; status?: string; owner?: string; updatedAt?: string; company?: string; appointmentId?: string | null }>> {
    return request(`/api/method/workshop.api.accounting.procurement_cases.list${buildQuery({ company, pageSize: 100 })}`)
  },
  async procurementCase(id: string): Promise<Record<string, unknown>> {
    return request(`/api/method/workshop.api.accounting.procurement_cases.get${buildQuery({ id })}`)
  },
  async procurementCaseActions(id: string): Promise<{ caseId: string; stage: string; actions: Array<{ action: string; label: string; requiredRole?: string | null; allowed: boolean; roleAllowed?: boolean; missing?: string[]; requiresReason: boolean; disabledReason?: string | null; toStage: string }>; roles?: string[] }> {
    return request(`/api/method/workshop.api.accounting.procurement_cases.available_actions${buildQuery({ id })}`)
  },
  async procurementCaseAction(id: string, action: string, note?: string, extra?: Record<string, unknown>): Promise<Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.procurement_cases.action', { method: 'POST', body: { id, data: { action, note, ...(extra || {}) } } })
  },
  async procurementSubmitCsProposal(id: string, data: { items: Array<Record<string, unknown>>; note?: string }): Promise<ProcurementDecisionRecord & Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.procurement_cases.submit_cs_proposal', { method: 'POST', body: { id, data } })
  },
  async procurementStoreReview(id: string, input: { storeReviewStatus: 'Stock Available' | 'Local Shortage' | 'Foreign Required'; procurementType: 'Local' | 'Foreign'; vendorRoute: 'Enlisted Vendor' | 'Non-enlisted Vendor' | 'Single Vendor'; note?: string; parts?: Array<{ partRequestId: string; storeReviewStatus: 'Stock Available' | 'Local Shortage' | 'Foreign Required'; procurementType: 'Local' | 'Foreign'; stockAvailable?: number; includeInProcurement?: boolean; note?: string }> }): Promise<Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.procurement_cases.store_review', { method: 'POST', body: { id, data: input } })
  },
  async procurementForeignMilestone(id: string, input: { customerConfirmation?: 'Not Required' | 'Pending' | 'Confirmed' | 'Rejected'; advanceStatus?: 'Not Required' | 'Pending' | 'Confirmed' | 'Partially Paid' | 'Paid'; advanceAmount?: number; shipmentEta?: string; note?: string }): Promise<Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.procurement_cases.foreign_milestone', { method: 'POST', body: { id, data: input } })
  },
  async createProcurementCaseFromPartRequest(partRequestId: string): Promise<Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.procurement_cases.create_from_part_request', { method: 'POST', body: { id: partRequestId, data: { partRequestId } } })
  },
  async procurementAttachQuotation(id: string, supplierQuotationId: string, reason?: string): Promise<Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.procurement_cases.attach_quotation', { method: 'POST', body: { id, data: { supplierQuotationId, reason } } })
  },
  async procurementRemoveQuotation(id: string, supplierQuotationId: string, reason?: string): Promise<Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.procurement_cases.remove_quotation', { method: 'POST', body: { id, data: { supplierQuotationId, reason: reason || 'Quotation removed from procurement case' } } })
  },
  async procurementSelectQuotation(id: string, supplierQuotationId: string, reason: string, finalSelections?: Array<Record<string, unknown>>): Promise<Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.procurement_cases.select_quotation', { method: 'POST', body: { id, data: { supplierQuotationId, reason, finalSelections } } })
  },
  async procurementApprovalPolicies(company?: string): Promise<{ data: ProcurementApprovalPolicy[]; defaults?: ProcurementApprovalPolicy[] }> {
    return request(`/api/method/workshop.api.accounting.approval_policies.list${buildQuery({ company })}`)
  },
  async procurementApprovalPolicyPreview(company: string, amount: number, procurementType?: 'Local' | 'Foreign', vendorRoute?: 'Enlisted Vendor' | 'Non-enlisted Vendor' | 'Single Vendor', supplierCount?: number): Promise<ProcurementPolicyPreview> {
    return request(`/api/method/workshop.api.accounting.approval_policies.preview${buildQuery({ company, amount, procurementType, vendorRoute, supplierCount })}`)
  },
  async saveProcurementApprovalPolicy(data: ProcurementApprovalPolicy): Promise<ProcurementApprovalPolicy> {
    return request('/api/method/workshop.api.accounting.approval_policies.save', { method: 'POST', body: { data } })
  },
  async financialClearances(company?: string): Promise<ApiListResponse<WorkshopFinancialClearanceDto>> {
    return request(`/api/method/workshop.api.financial_clearances.list${buildQuery({ company, pageSize: 100 })}`)
  },
  async approveFinancialClearance(id: string, note?: string) { return request(`/api/method/workshop.api.financial_clearances.approve`, { method: 'POST', body: { id, data: { note } } }) },
  async submitStockPayable(id: string): Promise<WorkshopFinancialClearanceDto> {
    return request<WorkshopFinancialClearanceDto>(`/api/method/workshop.api.financial_clearances.submit_stock_payable`, { method: 'POST', body: { id, data: {} } })
  },
  async recordStockSettlement(id: string, data: { amount?: number; referenceNo?: string; modeOfPayment?: string; postingDate?: string; paidFrom?: string; note?: string }): Promise<WorkshopFinancialClearanceDto> {
    return request<WorkshopFinancialClearanceDto>(`/api/method/workshop.api.financial_clearances.record_stock_settlement`, { method: 'POST', body: { id, data } })
  },
  async confirmStockReconciliation(id: string, data: { bankTransactionId?: string; note?: string }): Promise<WorkshopFinancialClearanceDto> {
    return request<WorkshopFinancialClearanceDto>(`/api/method/workshop.api.financial_clearances.confirm_stock_reconciliation`, { method: 'POST', body: { id, data } })
  },
  async submitWorkshopClearanceInvoice(id: string) { return request(`/api/method/workshop.api.financial_clearances.submit_linked_invoice`, { method: 'POST', body: { id, data: {} } }) },
  async recordWorkshopClearancePayment(id: string, data: Record<string, unknown>) { return request(`/api/method/workshop.api.financial_clearances.record_linked_payment`, { method: 'POST', body: { id, data } }) },
  async applyWorkshopClearanceException(id: string, data: Record<string, unknown>) { return request(`/api/method/workshop.api.financial_clearances.apply_exception`, { method: 'POST', body: { id, data } }) },
  async rejectFinancialClearance(id: string, note: string) { return request(`/api/method/workshop.api.financial_clearances.reject`, { method: 'POST', body: { id, data: { note } } }) },
  async returnFinancialClearance(id: string, note: string) { return request(`/api/method/workshop.api.financial_clearances.return_for_correction`, { method: 'POST', body: { id, data: { note } } }) },
  async accountingList(module: 'requisitions' | 'quotations' | 'compare_sheets' | 'purchase_orders' | 'receipts' | 'invoices' | 'payments' | 'journals', company?: string): Promise<ApiListResponse<Record<string, unknown>>> {
    return request(`/api/method/workshop.api.accounting.${module}.list${buildQuery({ company, pageSize: 100 })}`)
  },
  async accountingGet(module: 'requisitions' | 'quotations' | 'compare_sheets' | 'purchase_orders' | 'receipts' | 'invoices' | 'payments' | 'journals', id: string): Promise<Record<string, unknown>> {
    return request(`/api/method/workshop.api.accounting.${module}.get${buildQuery({ id })}`)
  },
  async accountingCreate(module: 'requisitions' | 'quotations', data: Record<string, unknown>): Promise<Record<string, unknown>> {
    return request(`/api/method/workshop.api.accounting.${module}.create`, { method: 'POST', body: { data } })
  },
  async accountingUpdate(module: 'quotations', id: string, data: Record<string, unknown>): Promise<Record<string, unknown>> {
    return request(`/api/method/workshop.api.accounting.${module}.update`, { method: 'POST', body: { id, data } })
  },
  async accountingCreateCompareSheet(data: { company: string; quotationIds: string[]; materialRequestId?: string; procurementCaseId?: string; overrideReason?: string; selections?: Array<{ casePartId: string; partName: string; selectedQuotationId: string; selectedVendorName: string; unitPrice: number; quantity: number; totalPrice: number }> }): Promise<Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.compare_sheets.create_from_quotations', { method: 'POST', body: { data } })
  },
  async accountingCreatePurchaseOrder(data: { compareSheetId: string; transactionDate?: string; scheduleDate?: string }): Promise<Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.purchase_orders.create_from_compare_sheet', { method: 'POST', body: { data } })
  },
  async accountingPlacePurchaseOrder(id: string, expectedDeliveryDate?: string): Promise<Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.purchase_orders.place', { method: 'POST', body: { data: { id, expectedDeliveryDate } } })
  },
  async accountingMarkPurchaseOrderInTransit(id: string): Promise<Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.purchase_orders.mark_in_transit', { method: 'POST', body: { data: { id } } })
  },
  async accountingMarkPurchaseOrderDelivered(id: string): Promise<Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.purchase_orders.mark_delivered', { method: 'POST', body: { data: { id } } })
  },
  async accountingCreateReceipt(data: { purchaseOrderId: string; postingDate?: string; items?: Array<{ purchaseOrderItemId: string; receivedQty: number; condition: 'good' | 'damaged' | 'partial' }>; notes?: string; attachmentFileIds?: string[] }): Promise<Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.receipts.create_from_purchase_order', { method: 'POST', body: { data } })
  },
  async supplierReturns(company?: string, procurementCaseId?: string): Promise<ApiListResponse<SupplierReturn>> {
    return request(`/api/method/workshop.api.accounting.supplier_returns.list${buildQuery({ company, procurementCaseId, pageSize: 100 })}`)
  },
  async createSupplierReturn(data: { receiptId: string; mode: 'Single Product' | 'Individual Item' | 'Credit Note' | 'Direct Return'; items: Array<{ purchaseReceiptItemId: string; qty: number }>; invoiceId?: string; reason?: string; postingDate?: string; submit?: boolean }): Promise<SupplierReturn> {
    return request('/api/method/workshop.api.accounting.supplier_returns.create_from_receipt', { method: 'POST', body: { data } })
  },
  async accountingCreateInvoice(data: { purchaseReceiptId: string; postingDate?: string; dueDate?: string; billNo?: string; billDate?: string; taxesAndCharges?: string; taxCategory?: string }): Promise<Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.invoices.create_from_receipt', { method: 'POST', body: { data } })
  },
  async accountingPurchaseOptions(company?: string): Promise<{ taxTemplates?: Array<{ id: string; name: string }>; taxCategories?: Array<{ id: string; name: string }>; bankAccounts?: Array<{ id: string; name: string }> }> {
    return request(`/api/method/workshop.api.accountant.purchases.options${buildQuery({ company })}`)
  },
  async accountingCreatePayment(data: Record<string, unknown>): Promise<Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.payments.create', { method: 'POST', body: { data } })
  },
  async accountingCreatePaymentForInvoice(data: { purchaseInvoiceId: string; amount?: number; modeOfPayment?: string; paidFrom?: string; referenceNo?: string; referenceDate?: string; postingDate?: string }): Promise<Record<string, unknown>> {
    return request('/api/method/workshop.api.accounting.payments.create_for_invoice', { method: 'POST', body: { data } })
  },
  async accountingItems(search?: string): Promise<ApiListResponse<{ id: string; itemCode: string; itemName: string; uom?: string }>> {
    return request(`/api/method/workshop.api.accounting.items${buildQuery({ search, pageSize: 100 })}`)
  },
  async accountingSuppliers(search?: string): Promise<ApiListResponse<{ id: string; name: string; type?: string }>> {
    return request(`/api/method/workshop.api.accounting.suppliers${buildQuery({ search, pageSize: 100 })}`)
  },
  async accountingCreateSupplier(data: { name: string; supplierType?: string; country?: string }): Promise<{ id: string; name: string; existing?: boolean }> {
    return request('/api/method/workshop.api.accounting.create_supplier', { method: 'POST', body: { data } })
  },
  async accountingAccounts(company?: string): Promise<ApiListResponse<{ id: string; name: string; type?: string; company?: string }>> {
    return request(`/api/method/workshop.api.accounting.accounts${buildQuery({ company, pageSize: 100 })}`)
  },
  async accountingPaymentModes(): Promise<ApiListResponse<{ id: string; name: string; type?: string }>> {
    return request('/api/method/workshop.api.accounting.payments.modes')
  },
  async accountingWorkflow(id: string): Promise<Record<string, unknown>> {
    return request(`/api/method/workshop.api.accounting.requisitions.workflow${buildQuery({ id })}`)
  },
  accountingPrintUrl(module: string, id: string): string {
    const doctype: Record<string, string> = { requisitions: 'Material Request', quotations: 'Supplier Quotation', compare_sheets: 'CW Compare Sheet', purchase_orders: 'Purchase Order', receipts: 'Purchase Receipt', invoices: 'Purchase Invoice', payments: 'Payment Entry', journals: 'Journal Entry' }
    return `${apiBaseUrl}/api/method/workshop.api.accounting.printing.document?doctype=${encodeURIComponent(doctype[module] || module)}&name=${encodeURIComponent(id)}`
  },
  customerQuotationPrintUrl(id: string): string {
    return `${apiBaseUrl}/api/method/workshop.api.customer_quotations.print_document?id=${encodeURIComponent(id)}`
  },
  procurementQuotationPacketPrintUrl(caseId: string): string {
    return `${apiBaseUrl}/api/method/workshop.api.accounting.printing.procurement_quotation_packet?id=${encodeURIComponent(caseId)}`
  },
  async accountingSubmit(module: 'requisitions' | 'quotations' | 'compare_sheets' | 'purchase_orders' | 'receipts' | 'invoices' | 'payments' | 'journals', id: string, reason?: string) {
    return request(`/api/method/workshop.api.accounting.${module}.submit`, { method: 'POST', body: { id, data: { reason } } })
  },

}
