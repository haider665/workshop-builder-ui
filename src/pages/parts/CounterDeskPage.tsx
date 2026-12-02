import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  InputAdornment,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import {
  Assignment,
  CheckCircle,
  DirectionsCar,
  FilterList,
  InfoOutlined,
  Inventory2,
  LocalShipping,
  Refresh,
  Search,
} from '@mui/icons-material'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material'
import { colors, pageLayout, radii, shadows } from '../../theme/tokens'
import { useCwStore } from '../../store/cwStore'
import { LiveCameraCapture } from '../../components/LiveCameraCapture'
import { useBackendData } from '../../hooks/useCREData'
import { workshopApi } from '../../services/workshopApi'
import { useToast } from '../../hooks/useToast'
import { matchesSearch } from '../../utils/search'
import type { CWBay, CWRequisition, CWRequisitionLine } from '../../types/cw'


/* ─────────────────────── Helpers ─────────────────────────────── */

function formatDate(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatTime(iso: string) {
  const d = new Date(iso)
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
}

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good Morning!'
  if (h < 17) return 'Good Afternoon!'
  return 'Good Evening!'
}

function todayString() {
  return new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })
}

function initials(name: string) {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
}

function InfoRow({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between', py: 1, borderBottom: `1px solid ${colors.border.subtle}` }}>
      <Typography sx={{ fontSize: '0.8rem', color: colors.slate[500] }}>{label}</Typography>
      <Typography sx={{ fontSize: '0.82rem', fontWeight: 700, color: colors.slate[900], textAlign: 'right' }}>
        {value ?? '—'}
      </Typography>
    </Stack>
  )
}

/* ─────────────────────── Styles ──────────────────────────────── */

const statCardSx = {
  bgcolor: colors.slate[800],
  color: '#fff',
  borderRadius: radii.md,
  p: 3,
  flex: 1,
  minWidth: 160,
} as const

const workCardSx = {
  bgcolor: colors.bg.card,
  border: `1px solid ${colors.border.default}`,
  borderRadius: radii.md,
  boxShadow: shadows.card,
  p: 2,
  minWidth: 260,
  flexShrink: 0,
} as const

const scrollContainerSx = {
  display: 'flex',
  gap: 2,
  overflowX: 'auto',
  pb: 1,
  '&::-webkit-scrollbar': { height: 6 },
  '&::-webkit-scrollbar-thumb': { bgcolor: colors.slate[300], borderRadius: 3 },
} as const

const badgeSx = {
  bgcolor: '#FEF3C7',
  color: '#92400E',
  fontSize: '0.7rem',
  fontWeight: 600,
  px: 1,
  py: 0.25,
  borderRadius: '4px',
  display: 'inline-block',
} as const

const chipColors: Record<string, { bg: string; color: string }> = {
  Created: { bg: '#F1F5F9', color: '#475569' },
  'Sent to Store': { bg: '#FEF3C7', color: '#92400E' },
  'Request Received': { bg: '#FEF3C7', color: '#92400E' },
  'Part Ready': { bg: '#DBEAFE', color: '#1E40AF' },
  'Partially Ready': { bg: '#FEF9C3', color: '#854D0E' },
  Picked: { bg: '#DBEAFE', color: '#1E40AF' },
  Received: { bg: '#DCFCE7', color: '#166534' },
  Closed: { bg: '#F1F5F9', color: '#475569' },
  'Return Raised': { bg: '#FEE2E2', color: '#991B1B' },
  Cancelled: { bg: '#F1F5F9', color: '#64748B' },
}

function hasPickProof(req?: Partial<CWRequisition>) {
  return Boolean(req?.pickProofUrl || req?.pickSignatureUrl || req?.pickPhotoUrls?.length)
}

function hasReceiveProof(req?: Partial<CWRequisition>) {
  return Boolean(req?.receiveProofUrl || req?.receiveSignatureUrl || req?.receivePhotoUrls?.length)
}

const PICKABLE_STATUSES = new Set(['Request Received', 'Part Ready', 'Partially Ready'])

function PartLinesTable({ lines, bays }: { lines: CWRequisitionLine[]; bays: CWBay[] }) {
  return (
    <TableContainer>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Part Name</TableCell>
            <TableCell>Part Number</TableCell>
            <TableCell>Qty</TableCell>
            <TableCell>Rack Location</TableCell>
            <TableCell>Bay</TableCell>
            <TableCell>Status</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {lines.map((line) => {
            const bay = bays.find((b) => b.id === line.bayId)
            return (
              <TableRow key={line.id}>
                <TableCell>{line.partName}</TableCell>
                <TableCell>{line.partNumber}</TableCell>
                <TableCell>{line.quantity}</TableCell>
                <TableCell>{line.rackLocation || '—'}</TableCell>
                <TableCell>{bay?.name || '—'}</TableCell>
                <TableCell>
                  {line.status}
                  {line.pendingReason ? ` (${line.pendingReason})` : ''}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

/* ─────────────────────── Component ──────────────────────────── */

export function CounterDeskPage() {
  const [search, setSearch] = useState('')
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null)
  const [infoPickerId, setInfoPickerId] = useState<string | null>(null)
  const [photoDialogReqId, setPhotoDialogReqId] = useState<string | null>(null)
  const [photoDialogAction, setPhotoDialogAction] = useState<'collect' | 'receive'>('collect')
  const [photoUploading, setPhotoUploading] = useState(false)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string>('')
  const [requisitions, setRequisitions] = useState<CWRequisition[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busyReqId, setBusyReqId] = useState<string | null>(null)

  const toast = useToast()
  const bays = useCwStore((s) => s.bays)

  useBackendData()

  const loadGeneration = useRef(0)

  const loadRequisitions = useCallback(async () => {
    const generation = ++loadGeneration.current
    setLoading(true)
    setLoadError(null)
    try {
      const pageSize = 100
      const first = await workshopApi.listRequisitions({ page: 1, pageSize })
      if (generation !== loadGeneration.current) return
      setRequisitions(first.data)
      setLoading(false)

      const totalPages = Math.ceil((first.meta.total ?? first.data.length) / pageSize)
      for (let page = 2; page <= totalPages; page += 1) {
        if (generation !== loadGeneration.current) return
        try {
          const next = await workshopApi.listRequisitions({ page, pageSize })
          if (generation !== loadGeneration.current) return
          setRequisitions((current) => {
            const seen = new Set(current.map((row) => row.id))
            return [...current, ...next.data.filter((row) => !seen.has(row.id))]
          })
        } catch (cause) {
          console.warn(`[counter-desk] requisitions page ${page} failed; keeping loaded data`, cause)
          break
        }
      }
    } catch (cause) {
      if (generation !== loadGeneration.current) return
      setLoadError('Unable to load counter requisitions. Please retry.')
      toast.error(cause, 'Unable to load counter requisitions.')
    } finally {
      if (generation === loadGeneration.current) setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void loadRequisitions()
    return () => { loadGeneration.current += 1 }
  }, [loadRequisitions])

  const applyUpdated = (updated: CWRequisition) => {
    setRequisitions((current) => current.map((row) => (row.id === updated.id ? updated : row)))
  }

  const acknowledge = async (reqId: string) => {
    setBusyReqId(reqId)
    try {
      applyUpdated(await workshopApi.acknowledgeRequisition(reqId))
      toast.success('Requisition acknowledged.')
    } catch (cause) {
      toast.error(cause, 'Unable to acknowledge this requisition.')
    } finally {
      setBusyReqId(null)
    }
  }

  const pickParts = async (req: CWRequisition) => {
    setBusyReqId(req.id)
    try {
      const lines = req.status === 'Partially Ready'
        ? req.lines.filter((line) => line.status === 'Part Ready')
        : req.lines.filter((line) => !['Received', 'Closed', 'Return Raised'].includes(line.status))
      applyUpdated(await workshopApi.pickRequisition(req.id, lines.map((line) => ({ lineId: line.id, ready: true }))))
      toast.success('Parts picked from counter stock.')
    } catch (cause) {
      toast.error(cause, 'Unable to pick these parts.')
    } finally {
      setBusyReqId(null)
    }
  }

  /* ── Reference data ── */

  const appointments = useCwStore((s) => s.appointments)
  const customers = useCwStore((s) => s.customers)
  const vehicles = useCwStore((s) => s.vehicles)
  const users = useCwStore((s) => s.users)
  const jobs = useCwStore((s) => s.jobs)

  /* ── Enriched requisitions ── */

  const enrichedReqs = useMemo(() => {
    return requisitions.map((req) => {
      const appt = appointments.find((a) => a.id === req.appointmentId)
      const customer = appt ? customers.find((c) => c.id === appt.customerId) : undefined
      const vehicle = appt ? vehicles.find((v) => v.id === appt.vehicleId) : undefined
      const user = users.find((u) => u.id === req.requestedByUserId)
      return {
        id: req.id,
        reqNumber: req.requisitionNumber,
        appointmentNumber: appt?.id ?? req.appointmentId,
        requestedOn: req.createdAt,
        requestedBy: user?.fullName ?? customer?.fullName ?? req.requestedByUserId,
        phone: customer?.phone ?? '—',
        vehicle: vehicle ? `${vehicle.make ?? ''} ${vehicle.model ?? ''}`.trim() || vehicle.registrationNo : '—',
        vin: vehicle?.vin ?? '—',
        status: req.status,
      }
    })
  }, [requisitions, appointments, customers, vehicles, users])

  /* ── Picker cards (requisitions in Picked status) ── */

  const pickerCards = useMemo(() => {
    return requisitions
      .filter((r) => r.status === 'Picked')
      .map((r) => {
        const user = users.find((u) => u.id === r.pickedByUserId)
        const requester = users.find((u) => u.id === r.requestedByUserId)
        const appointment = appointments.find((a) => a.id === r.appointmentId)
        const job = jobs.find((j) => j.appointmentId === r.appointmentId)
        const vehicle = appointment ? vehicles.find((v) => v.id === appointment.vehicleId) : undefined
        const partSummary = r.lines.map((line) => `${line.partName} × ${line.quantity}`).join(' · ') || '—'
        return {
          id: r.id,
          reqNumber: r.requisitionNumber,
          appointmentNumber: appointment?.id ?? r.appointmentId ?? '—',
          jobNumber: job?.id ?? '—',
          partSummary,
          requestedBy: requester?.fullName ?? r.requestedByUserId,
          picker: user?.fullName ?? '—',
          completed: hasPickProof(r),
          date: formatDate(r.pickedAt ?? r.updatedAt),
          time: formatTime(r.pickedAt ?? r.updatedAt),
          registrationNo: vehicle?.registrationNo ?? '—',
          vin: vehicle?.vin ?? '—',
          make: vehicle?.make ?? '',
          model: vehicle?.model ?? '',
          modelYear: vehicle?.modelYear,
        }
      })
  }, [requisitions, users, appointments, jobs, vehicles])

  /* ── Receiver cards (requisitions in Received status) ── */

  const receiverCards = useMemo(() => {
    return requisitions
      .filter((r) => r.status === 'Received')
      .map((r) => {
        const user = users.find((u) => u.id === r.receivedByUserId)
        const requester = users.find((u) => u.id === r.requestedByUserId)
        const partSummary = r.lines.map((line) => `${line.partName} × ${line.quantity}`).join(' · ') || '—'
        return {
          id: r.id,
          reqNumber: r.requisitionNumber,
          partSummary,
          requestedBy: requester?.fullName ?? r.requestedByUserId,
          technician: user?.fullName ?? '—',
          completed: hasReceiveProof(r),
          date: formatDate(r.receivedAt ?? r.updatedAt),
          time: formatTime(r.receivedAt ?? r.updatedAt),
        }
      })
  }, [requisitions, users])

  /* ── Derived ── */

  const pendingCount = requisitions.filter(
    (r) => !['Picked', 'Received', 'Closed', 'Cancelled'].includes(r.status),
  ).length
  const pickedCount = requisitions.filter((r) => r.status === 'Picked').length
  const deliveredCount = requisitions.filter((r) => r.status === 'Received').length

  const filteredReqs = enrichedReqs.filter((r) => {
    if (!search.trim()) return true
    return matchesSearch(r, search)
  })

  const infoPickerCard = pickerCards.find((card) => card.id === infoPickerId)
  const photoReq = requisitions.find((r) => r.id === photoDialogReqId)
  const photoReqContext = enrichedReqs.find((r) => r.id === photoDialogReqId)
  const photoLines = photoReq
    ? photoDialogAction === 'collect'
      ? photoReq.lines.filter((line) => line.status === 'Picked')
      : photoReq.lines
    : []
  const photoDisplayLines = photoLines.length > 0 ? photoLines : (photoReq?.lines ?? [])

  /* ── Render ── */

  return (
    <Box sx={{ py: pageLayout.py, px: pageLayout.px }}>
      <Stack spacing={3.5}>
        {/* ════════════ Dashboard Header ════════════ */}
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          sx={{ justifyContent: 'space-between', alignItems: { md: 'center' }, gap: 1 }}
        >
          <Box>
            <Typography
              sx={{
                fontWeight: 800,
                fontSize: { xs: '1.5rem', md: '1.85rem' },
                color: colors.slate[900],
                letterSpacing: '-0.02em',
              }}
            >
              {getGreeting()}
            </Typography>
            <Typography sx={{ color: colors.slate[500], fontSize: '0.875rem' }}>
              Your task stats are ready for today!
            </Typography>
          </Box>
          <Typography sx={{ color: colors.slate[500], fontSize: '0.875rem', whiteSpace: 'nowrap' }}>
            It&apos;s {todayString()}
          </Typography>
        </Stack>

        {loading && (
          <Alert severity="info">Loading counter requisitions…</Alert>
        )}
        {loadError && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" startIcon={<Refresh />} onClick={() => void loadRequisitions()}>
                Retry
              </Button>
            }
          >
            {loadError}
          </Alert>
        )}

        {/* ════════════ Stat Cards ════════════ */}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          {/* Pending */}
          <Box sx={statCardSx}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <Assignment sx={{ fontSize: 28, opacity: 0.8 }} />
              <Box>
                <Typography sx={{ fontSize: '1.5rem', fontWeight: 800, lineHeight: 1 }}>
                  {pendingCount}
                </Typography>
                <Typography sx={{ fontSize: '0.8rem', opacity: 0.7, mt: 0.25 }}>
                  Pending
                </Typography>
              </Box>
            </Stack>
          </Box>

          {/* Picked */}
          <Box sx={statCardSx}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <LocalShipping sx={{ fontSize: 28, opacity: 0.8 }} />
              <Box>
                <Typography sx={{ fontSize: '1.5rem', fontWeight: 800, lineHeight: 1 }}>
                  {pickedCount}
                </Typography>
                <Typography sx={{ fontSize: '0.8rem', opacity: 0.7, mt: 0.25 }}>
                  Picked
                </Typography>
              </Box>
            </Stack>
          </Box>

          {/* Delivered */}
          <Box sx={statCardSx}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <CheckCircle sx={{ fontSize: 28, opacity: 0.8 }} />
              <Box>
                <Typography sx={{ fontSize: '1.5rem', fontWeight: 800, lineHeight: 1 }}>
                  {deliveredCount}
                </Typography>
                <Typography sx={{ fontSize: '0.8rem', opacity: 0.7, mt: 0.25 }}>
                  Delivered
                </Typography>
              </Box>
            </Stack>
          </Box>
        </Stack>

        {/* ════════════ Picker Section ════════════ */}
        <Box>
          <Typography sx={{ fontWeight: 700, fontSize: '1.1rem', color: colors.slate[900], mb: 1.5 }}>
            Picker
          </Typography>
          <Box sx={scrollContainerSx}>
            {pickerCards.length === 0 ? (
              <Typography sx={{ fontSize: '0.875rem', color: colors.slate[400], py: 4, width: '100%', textAlign: 'center' }}>
                No items to pick
              </Typography>
            ) : (
              pickerCards.map((card) => (
                <Box key={card.id} sx={workCardSx}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
                    <Inventory2 sx={{ fontSize: 18, color: colors.slate[500] }} />
                    <Box>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.875rem', color: colors.slate[900] }}>
                        {card.reqNumber}
                      </Typography>
                      <Typography sx={{ fontSize: '0.75rem', color: colors.slate[500] }}>
                        {card.partSummary}
                      </Typography>
                    </Box>
                    <Chip
                      size="small"
                      label={card.completed ? 'Completed' : 'Ready for handover'}
                      sx={{
                        ml: 'auto',
                        fontWeight: 700,
                        fontSize: '0.65rem',
                        bgcolor: card.completed ? '#DCFCE7' : '#DBEAFE',
                        color: card.completed ? '#166534' : '#1E40AF',
                      }}
                    />
                  </Stack>

                  <Stack spacing={0.5} sx={{ mb: 1.5 }}>
                    <Typography sx={{ fontSize: '0.75rem', color: colors.slate[500] }}>
                      Appointment:{' '}
                      <Box component="span" sx={{ fontWeight: 600, color: colors.slate[700] }}>
                        {card.appointmentNumber}
                      </Box>
                    </Typography>
                    <Typography sx={{ fontSize: '0.75rem', color: colors.slate[500] }}>
                      Job:{' '}
                      <Box component="span" sx={{ fontWeight: 600, color: colors.slate[700] }}>
                        {card.jobNumber}
                      </Box>
                    </Typography>
                    <Typography sx={{ fontSize: '0.75rem', color: colors.slate[500] }}>
                      Requested By:{' '}
                      <Box component="span" sx={{ fontWeight: 600, color: colors.slate[700] }}>
                        {card.requestedBy}
                      </Box>
                    </Typography>
                    <Typography sx={{ fontSize: '0.75rem', color: colors.slate[500] }}>
                      Picker:{' '}
                      <Box component="span" sx={{ fontWeight: 600, color: colors.slate[700] }}>
                        {card.picker}
                      </Box>
                    </Typography>
                  </Stack>

                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <Box sx={badgeSx}>{card.date}</Box>
                    <Box sx={badgeSx}>{card.time}</Box>
                    <Box sx={{ flex: 1 }} />
                    <IconButton
                      size="small"
                      aria-label={`Vehicle information for ${card.reqNumber}`}
                      title="Vehicle information"
                      onClick={() => setInfoPickerId(card.id)}
                      sx={{
                        border: `1px solid ${colors.border.default}`,
                        color: colors.slate[600],
                        p: 0.5,
                        '&:hover': { borderColor: colors.border.strong, bgcolor: colors.bg.subtle },
                      }}
                    >
                      <InfoOutlined sx={{ fontSize: '1rem' }} />
                    </IconButton>
                    <Button
                      size="small"
                      variant="outlined"
                      sx={{
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        borderColor: colors.border.default,
                        color: colors.slate[700],
                        borderRadius: '6px',
                        px: 1.5,
                        py: 0.25,
                        textTransform: 'none',
                        '&:hover': { borderColor: colors.border.strong, bgcolor: colors.bg.subtle },
                      }}
                      onClick={() => setSelectedReqId(card.id)}
                    >Review</Button>
                  </Stack>
                </Box>
              ))
            )}
          </Box>
        </Box>

        {/* ════════════ Receiver Section ════════════ */}
        <Box>
          <Typography sx={{ fontWeight: 700, fontSize: '1.1rem', color: colors.slate[900], mb: 1.5 }}>
            Receiver
          </Typography>
          <Box sx={scrollContainerSx}>
            {receiverCards.length === 0 ? (
              <Typography sx={{ fontSize: '0.875rem', color: colors.slate[400], py: 4, width: '100%', textAlign: 'center' }}>
                No items to receive
              </Typography>
            ) : (
              receiverCards.map((card) => (
                <Box key={card.id} sx={workCardSx}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
                    <Inventory2 sx={{ fontSize: 18, color: colors.slate[500] }} />
                    <Box>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.875rem', color: colors.slate[900] }}>
                        {card.reqNumber}
                      </Typography>
                      <Typography sx={{ fontSize: '0.75rem', color: colors.slate[500] }}>
                        {card.partSummary}
                      </Typography>
                    </Box>
                    <Chip
                      size="small"
                      label={card.completed ? 'Completed' : 'Received'}
                      sx={{
                        ml: 'auto',
                        fontWeight: 700,
                        fontSize: '0.65rem',
                        bgcolor: card.completed ? '#DCFCE7' : '#DBEAFE',
                        color: card.completed ? '#166534' : '#1E40AF',
                      }}
                    />
                  </Stack>

                  <Stack spacing={0.5} sx={{ mb: 1.5 }}>
                    <Typography sx={{ fontSize: '0.75rem', color: colors.slate[500] }}>
                      Requested By:{' '}
                      <Box component="span" sx={{ fontWeight: 600, color: colors.slate[700] }}>
                        {card.requestedBy}
                      </Box>
                    </Typography>
                    <Typography sx={{ fontSize: '0.75rem', color: colors.slate[500] }}>
                      Technician:{' '}
                      <Box component="span" sx={{ fontWeight: 600, color: colors.slate[700] }}>
                        {card.technician}
                      </Box>
                    </Typography>
                  </Stack>

                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <Box sx={badgeSx}>{card.date}</Box>
                    <Box sx={badgeSx}>{card.time}</Box>
                    <Box sx={{ flex: 1 }} />
                    <Button
                      size="small"
                      variant="outlined"
                      sx={{
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        borderColor: colors.border.default,
                        color: colors.slate[700],
                        borderRadius: '6px',
                        px: 1.5,
                        py: 0.25,
                        textTransform: 'none',
                        '&:hover': { borderColor: colors.border.strong, bgcolor: colors.bg.subtle },
                      }}
                      onClick={() => setSelectedReqId(card.id)}
                    >Review</Button>
                  </Stack>
                </Box>
              ))
            )}
          </Box>
        </Box>

        {/* ════════════ Part Requisition List ════════════ */}
        <Box>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            sx={{ justifyContent: 'space-between', alignItems: { md: 'flex-end' }, gap: 1, mb: 2 }}
          >
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: '1.1rem', color: colors.slate[900] }}>
                Part Requisition List
              </Typography>
              <Typography sx={{ fontSize: '0.8rem', color: colors.slate[500] }}>
                Description
              </Typography>
            </Box>
            <Typography sx={{ fontSize: '0.8rem', color: colors.slate[500] }}>
              Showing {filteredReqs.length} of {enrichedReqs.length} Results
            </Typography>
          </Stack>

          {/* Search + Filter */}
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 2 }}>
            <TextField
              placeholder="Search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              fullWidth
              size="small"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search sx={{ color: colors.slate[400], fontSize: 20 }} />
                    </InputAdornment>
                  ),
                },
              }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: radii.sm,
                  bgcolor: colors.bg.card,
                  '& fieldset': { borderColor: colors.border.default },
                  '&:hover fieldset': { borderColor: colors.border.strong },
                },
              }}
            />
            <Button
              variant="outlined"
              startIcon={<FilterList />}
              sx={{
                borderColor: colors.border.default,
                color: colors.slate[600],
                fontWeight: 600,
                borderRadius: radii.sm,
                px: 2.5,
                whiteSpace: 'nowrap',
                '&:hover': { borderColor: colors.border.strong, bgcolor: colors.bg.subtle },
              }}
            >
              Filters
            </Button>
          </Stack>

          {/* Table */}
          <TableContainer
            sx={{
              bgcolor: colors.bg.card,
              border: `1px solid ${colors.border.default}`,
              borderRadius: radii.md,
              boxShadow: shadows.card,
            }}
          >
            <Table>
              <TableHead>
                <TableRow>
                  {[
                    'Requisition Number',
                    'Repair Order Number',
                    'Requested On',
                    'Requested By',
                    'Vehicle',
                    'Status',
                    '',
                  ].map((h) => (
                    <TableCell
                      key={h}
                      sx={{
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        color: colors.slate[500],
                        borderBottom: `1px solid ${colors.border.default}`,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {h}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredReqs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} sx={{ textAlign: 'center', py: 6, borderBottom: 'none' }}>
                      <Typography sx={{ fontSize: '0.875rem', color: colors.slate[400] }}>
                        {loading ? 'Loading requisitions…' : loadError ? 'Unable to load requisitions.' : 'No requisitions found'}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredReqs.map((req) => {
                    const chip = chipColors[req.status] ?? { bg: '#F1F5F9', color: '#475569' }
                    return (
                      <TableRow
                        key={req.id}
                        sx={{ '&:hover': { bgcolor: colors.bg.cardHover }, cursor: 'pointer' }}
                        onClick={() => setSelectedReqId(req.id)}
                      >
                        {/* Requisition Number */}
                        <TableCell
                          sx={{
                            fontWeight: 600,
                            fontSize: '0.875rem',
                            color: colors.slate[900],
                            borderBottom: `1px solid ${colors.border.subtle}`,
                          }}
                        >
                          {req.reqNumber}
                        </TableCell>

                        {/* Repair Order Number */}
                        <TableCell sx={{ borderBottom: `1px solid ${colors.border.subtle}` }}>
                          <Typography
                            sx={{
                              fontSize: '0.875rem',
                              fontWeight: 600,
                              color: colors.accent.blue,
                              cursor: 'pointer',
                              '&:hover': { textDecoration: 'underline' },
                            }}
                          >
                            {req.appointmentNumber}
                          </Typography>
                        </TableCell>

                        {/* Requested On */}
                        <TableCell sx={{ borderBottom: `1px solid ${colors.border.subtle}`, whiteSpace: 'nowrap' }}>
                          <Typography sx={{ fontWeight: 600, fontSize: '0.875rem', color: colors.slate[900] }}>
                            {formatTime(req.requestedOn)}
                          </Typography>
                          <Typography sx={{ fontSize: '0.75rem', color: colors.slate[500] }}>
                            {formatDate(req.requestedOn)}
                          </Typography>
                        </TableCell>

                        {/* Requested By */}
                        <TableCell sx={{ borderBottom: `1px solid ${colors.border.subtle}` }}>
                          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                            <Box
                              sx={{
                                width: 36,
                                height: 36,
                                borderRadius: '50%',
                                bgcolor: colors.accent.indigo,
                                color: '#fff',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '0.8rem',
                                fontWeight: 700,
                                flexShrink: 0,
                              }}
                            >
                              {initials(req.requestedBy)}
                            </Box>
                            <Box>
                              <Typography sx={{ fontWeight: 600, fontSize: '0.875rem', color: colors.slate[900] }}>
                                {req.requestedBy}
                              </Typography>
                              <Typography sx={{ fontSize: '0.75rem', color: colors.slate[500] }}>
                                {req.phone}
                              </Typography>
                            </Box>
                          </Stack>
                        </TableCell>

                        {/* Vehicle */}
                        <TableCell sx={{ borderBottom: `1px solid ${colors.border.subtle}` }}>
                          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                            <DirectionsCar sx={{ fontSize: 18, color: colors.slate[400] }} />
                            <Box>
                              <Typography sx={{ fontWeight: 600, fontSize: '0.875rem', color: colors.slate[900] }}>
                                {req.vehicle}
                              </Typography>
                              <Typography sx={{ fontSize: '0.75rem', color: colors.slate[500] }}>
                                {req.vin}
                              </Typography>
                            </Box>
                          </Stack>
                        </TableCell>

                        {/* Status */}
                        <TableCell sx={{ borderBottom: `1px solid ${colors.border.subtle}` }}>
                          <Chip
                            size="small"
                            label={req.status}
                            sx={{
                              fontWeight: 600,
                              fontSize: '0.75rem',
                              bgcolor: chip.bg,
                              color: chip.color,
                              border: 'none',
                            }}
                          />
                        </TableCell>

                        {/* Actions */}
                        
                        {/* Actions */}
                        <TableCell sx={{ borderBottom: `1px solid ${colors.border.subtle}` }}>
                          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                            {req.status === 'Sent to Store' && (
                              <Button
                                size="small"
                                variant="outlined"
                                 color="success"
                                 disabled={busyReqId === req.id}
                                 onClick={(e) => { e.stopPropagation(); void acknowledge(req.id); }}

                              >
                                Acknowledge
                              </Button>
                            )}
                            {PICKABLE_STATUSES.has(req.status) && (
                              <Button
                                size="small"
                                variant="contained"
                                 color="info"
                                 disabled={busyReqId === req.id}
                                 onClick={(e) => {

                                  e.stopPropagation();
                                  const fullReq = requisitions.find((r) => r.id === req.id);
                                  if (fullReq) void pickParts(fullReq);
                                }}
                              >
                                Pick Parts
                              </Button>
                            )}
                            {req.status === 'Picked' && !hasPickProof(requisitions.find((r) => r.id === req.id)) && (
                              <Button
                                size="small"
                                variant="contained"
                                color="warning"
                                onClick={(e) => { e.stopPropagation(); setPhotoDialogAction('collect'); setPhotoDialogReqId(req.id); }}
                              >
                                Hand Over
                              </Button>
                            )}
                            {req.status === 'Picked' && hasPickProof(requisitions.find((r) => r.id === req.id)) && (
                              <Button
                                size="small"
                                variant="contained"
                                color="success"
                                onClick={(e) => {
                                  e.stopPropagation(); setPhotoDialogAction('receive'); setPhotoDialogReqId(req.id)
                                }}
                              >
                                Confirm Received
                              </Button>
                            )}
                          </Stack>
                        </TableCell>

                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      
        {/* Detail Dialog */}
        <Dialog open={!!selectedReqId} onClose={() => setSelectedReqId(null)} maxWidth="md" fullWidth>
          {(() => {
            const req = requisitions.find((r) => r.id === selectedReqId)
            if (!req) return null
            const reqContext = enrichedReqs.find((r) => r.id === req.id)
            const handoverProofs = [req.pickSignatureUrl, ...(req.pickPhotoUrls ?? [])].filter((url): url is string => Boolean(url))
            const receiptProofs = [req.receiveSignatureUrl, ...(req.receivePhotoUrls ?? [])].filter((url): url is string => Boolean(url))
            return (
              <>
                <DialogTitle>Requisition {req.requisitionNumber} Details</DialogTitle>
                <DialogContent>
                  <Box
                    sx={{
                      p: 1.5,
                      mb: 2,
                      border: `1px solid ${colors.border.default}`,
                      borderRadius: radii.sm,
                      bgcolor: colors.bg.subtle,
                    }}
                  >
                    <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap', alignItems: 'center', rowGap: 0.5 }}>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.85rem', color: colors.slate[900] }}>
                        {req.requisitionNumber}
                      </Typography>
                      <Chip size="small" label={req.status} sx={{ fontWeight: 600, fontSize: '0.7rem' }} />
                      <Typography sx={{ fontSize: '0.78rem', color: colors.slate[600] }}>
                        Appointment: {reqContext?.appointmentNumber ?? req.appointmentId}
                      </Typography>
                      <Typography sx={{ fontSize: '0.78rem', color: colors.slate[600] }}>
                        Requested by: {reqContext?.requestedBy ?? req.requestedByUserId}
                      </Typography>
                      <Typography sx={{ fontSize: '0.78rem', color: colors.slate[600] }}>
                        Vehicle: {reqContext?.vehicle ?? '—'} {reqContext?.vin ? `(${reqContext.vin})` : ''}
                      </Typography>
                    </Stack>
                    {req.urgencyNote && (
                      <Typography sx={{ mt: 0.75, fontSize: '0.78rem', color: '#92400E' }}>
                        Urgency note: {req.urgencyNote}
                      </Typography>
                    )}
                  </Box>
                  <PartLinesTable lines={req.lines} bays={bays} />
                  
                  {/* Photo Proofs */}
                  {handoverProofs.length > 0 || receiptProofs.length > 0 ? (
                    <Box sx={{ mt: 3 }}>
                      <Typography variant="subtitle2" sx={{ mb: 1 }}>Photo Proofs</Typography>
                      <Stack direction="row" spacing={2} sx={{ flexWrap: 'wrap', gap: 2 }}>
                        {handoverProofs.map((url, i) => (
                          <Box key={`handover-${i}`} sx={{ p: 1, border: `1px solid ${colors.border.default}`, borderRadius: 1 }}>
                            <Typography variant="caption" color="text.secondary">Handover</Typography>
                            <Box
                              component="img"
                              src={url}
                              alt="Handover proof"
                              sx={{ width: 80, height: 80, objectFit: 'cover', mt: 0.5, borderRadius: 1 }}
                            />
                          </Box>
                        ))}
                        {receiptProofs.map((url, i) => (
                          <Box key={`received-${i}`} sx={{ p: 1, border: `1px solid ${colors.border.default}`, borderRadius: 1 }}>
                            <Typography variant="caption" color="text.secondary">Received</Typography>
                            <Box
                              component="img"
                              src={url}
                              alt="Receipt proof"
                              sx={{ width: 80, height: 80, objectFit: 'cover', mt: 0.5, borderRadius: 1 }}
                            />
                          </Box>
                        ))}
                      </Stack>
                    </Box>
                  ) : null}
                </DialogContent>
                <DialogActions sx={{ p: 2, borderTop: `1px solid ${colors.border.default}` }}>
                  <Button onClick={() => setSelectedReqId(null)}>Close</Button>
                  
                  {req.status === 'Sent to Store' && (
                    <Button variant="outlined" color="success" disabled={busyReqId === req.id} onClick={() => { void acknowledge(req.id); setSelectedReqId(null); }}>
                      Acknowledge
                    </Button>
                  )}
                  {PICKABLE_STATUSES.has(req.status) && (
                    <Button variant="contained" color="info" disabled={busyReqId === req.id} onClick={() => {
                      void pickParts(req);
                      setSelectedReqId(null);
                    }}>
                      Pick Parts
                    </Button>
                  )}
                  {req.status === 'Picked' && !hasPickProof(req) && (
                    <Button variant="contained" color="warning" onClick={() => { setSelectedReqId(null); setPhotoDialogAction('collect'); setPhotoDialogReqId(req.id); }}>
                      Hand Over
                    </Button>
                  )}
                  {req.status === 'Picked' && hasPickProof(req) && (
                    <Button variant="contained" color="success" onClick={() => {
                      setSelectedReqId(null); setPhotoDialogAction('receive'); setPhotoDialogReqId(req.id)
                    }}>
                      Confirm Received
                    </Button>
                  )}
                </DialogActions>
              </>
            )
          })()}
        </Dialog>

        {/* Vehicle Information Dialog */}
        <Dialog open={!!infoPickerId} onClose={() => setInfoPickerId(null)} maxWidth="sm" fullWidth>
          <DialogTitle>Vehicle Information</DialogTitle>
          <DialogContent>
            {infoPickerCard ? (
              <Box sx={{ mt: 1 }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5, flexWrap: 'wrap' }}>
                  <Typography sx={{ fontWeight: 700, fontSize: '0.85rem', color: colors.slate[900] }}>
                    {infoPickerCard.reqNumber}
                  </Typography>
                  <Chip size="small" label={infoPickerCard.completed ? 'Completed' : 'Ready for handover'} sx={{ fontWeight: 700, fontSize: '0.68rem' }} />
                </Stack>
                <InfoRow label="Registration Number" value={infoPickerCard.registrationNo} />
                <InfoRow label="VIN" value={infoPickerCard.vin} />
                <InfoRow label="Make" value={infoPickerCard.make} />
                <InfoRow label="Model" value={infoPickerCard.model} />
                <InfoRow label="Year" value={infoPickerCard.modelYear} />
                <InfoRow label="Appointment Number" value={infoPickerCard.appointmentNumber} />
                <InfoRow label="Job Number" value={infoPickerCard.jobNumber} />
              </Box>
            ) : null}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setInfoPickerId(null)}>Close</Button>
          </DialogActions>
        </Dialog>

        {/* Photo Capture Dialog */}
        <Dialog open={!!photoDialogReqId} onClose={() => { setPhotoDialogReqId(null); setPhotoFile(null); setPhotoPreview(''); }} maxWidth="sm" fullWidth>
          <DialogTitle>{photoDialogAction === 'collect' ? 'Capture Handover Photo' : 'Capture Receipt Photo'}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {photoReq && (
                <Box
                  sx={{
                    p: 1.5,
                    border: `1px solid ${colors.border.default}`,
                    borderRadius: radii.sm,
                    bgcolor: colors.bg.subtle,
                  }}
                >
                  <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap', alignItems: 'center', rowGap: 0.5, mb: 1 }}>
                    <Typography sx={{ fontWeight: 700, fontSize: '0.85rem', color: colors.slate[900] }}>
                      {photoReq.requisitionNumber}
                    </Typography>
                    <Chip size="small" label={photoReq.status} sx={{ fontWeight: 600, fontSize: '0.7rem' }} />
                    <Typography sx={{ fontSize: '0.78rem', color: colors.slate[600] }}>
                      Requested by: {photoReqContext?.requestedBy ?? photoReq.requestedByUserId}
                    </Typography>
                    <Typography sx={{ fontSize: '0.78rem', color: colors.slate[600] }}>
                      Vehicle: {photoReqContext?.vehicle ?? '—'} {photoReqContext?.vin ? `(${photoReqContext.vin})` : ''}
                    </Typography>
                  </Stack>
                  <PartLinesTable lines={photoDisplayLines} bays={bays} />
                </Box>
              )}
              <LiveCameraCapture label={photoDialogAction === 'collect' ? 'Take handover photo' : 'Take receipt photo'} filenamePrefix={photoDialogAction === 'collect' ? 'parts-handover' : 'parts-receipt'} onCapture={(file) => { setPhotoFile(file); setPhotoPreview(URL.createObjectURL(file)) }} />
              {photoPreview && (
                <Box
                  component="img"
                  src={photoPreview}
                  sx={{ width: '100%', maxHeight: 300, objectFit: 'contain', borderRadius: 1 }}
                />
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => { setPhotoDialogReqId(null); setPhotoFile(null); setPhotoPreview(''); }}>Cancel</Button>
            <Button
              variant="contained"
              disabled={!photoFile || photoUploading}
              onClick={async () => {
                if (photoDialogReqId && photoFile) {
                  setPhotoUploading(true)
                  try {
                    const uploaded = await workshopApi.uploadFile(photoFile, { isPrivate: true })
                    const updated = photoDialogAction === 'collect'
                      ? await workshopApi.collectRequisition(photoDialogReqId, { photoUrls: [uploaded.fileUrl] })
                      : await workshopApi.receiveRequisition(photoDialogReqId, { photoUrls: [uploaded.fileUrl] })
                    applyUpdated(updated)
                    toast.success(photoDialogAction === 'collect' ? 'Parts handover recorded.' : 'Parts receipt confirmed.')
                  } catch (cause) { toast.error(cause, 'Evidence upload failed. Please retake the photo.') }
                  finally { setPhotoUploading(false) }
                }
                setPhotoDialogReqId(null);
                setPhotoFile(null);
                setPhotoPreview('');
              }}
            >
              Submit Photo
            </Button>
          </DialogActions>
        </Dialog>
      </Stack>
    </Box>
  )
}
