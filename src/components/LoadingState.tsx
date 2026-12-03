import { Box, CircularProgress, Stack, Typography } from '@mui/material'

type LoadingStateProps = {
  label?: string
  detail?: string
  minHeight?: number
}

/** Consistent non-blocking record loader used while a store-backed detail page resolves. */
export function LoadingState({ label = 'Loading…', detail, minHeight = 220 }: LoadingStateProps) {
  return (
    <Box role="status" aria-live="polite" sx={{ minHeight, display: 'grid', placeItems: 'center', p: 4 }}>
      <Stack spacing={1.5} sx={{ alignItems: 'center' }}>
        <CircularProgress size={28} />
        <Typography sx={{ fontWeight: 700, fontSize: '0.9rem', color: 'text.secondary' }}>{label}</Typography>
        {detail ? <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>{detail}</Typography> : null}
      </Stack>
    </Box>
  )
}
