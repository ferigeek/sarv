import { ReloadOutlined } from '@ant-design/icons'
import { App, Button, DatePicker, Select, Tooltip, Typography } from 'antd'

import { useFilters } from '../filters/useFilters'
import {
  INTERVAL_OPTIONS,
  PRESET_OPTIONS,
  validateRange,
} from '../filters/rangePresets'

const { RangePicker } = DatePicker

const PRESET_SELECT_OPTIONS = PRESET_OPTIONS.map(({ value, label }) => ({
  value,
  label,
}))

export function RangeControls({ vertical = false }) {
  const filters = useFilters()
  const { message } = App.useApp()

  function handlePreset(value) {
    filters.setPreset(value)
  }

  function handleInterval(value) {
    const error = validateRange(filters.start, filters.end, value)
    if (error) {
      message.warning(error)
      return
    }
    filters.setInterval(value)
  }

  function handleRange(dates) {
    if (!dates?.[0] || !dates?.[1]) return
    const [start, end] = dates
    const error = validateRange(start, end, filters.interval)
    if (error) {
      message.warning(error)
      return
    }
    filters.setCustomRange(dates)
  }

  return (
    <div className={vertical ? 'range-controls vertical' : 'range-controls'}>
      {vertical ? (
        <div className="filter-field">
          <Typography.Text type="secondary" className="filter-label">
            Range
          </Typography.Text>
          <Select
            aria-label="Report range preset"
            options={PRESET_SELECT_OPTIONS}
            value={filters.preset}
            onChange={handlePreset}
          />
        </div>
      ) : (
        <Select
          aria-label="Report range preset"
          className="range-preset-select"
          options={PRESET_SELECT_OPTIONS}
          value={filters.preset}
          onChange={handlePreset}
        />
      )}

      <RangePicker
        allowClear={false}
        aria-label="Custom report range"
        className="range-picker"
        format="MMM D, HH:mm"
        showTime={{ format: 'HH:mm' }}
        value={[filters.start, filters.end]}
        onChange={handleRange}
      />

      {vertical ? (
        <div className="filter-field">
          <Typography.Text type="secondary" className="filter-label">
            Interval
          </Typography.Text>
          <Select
            aria-label="Report interval"
            options={INTERVAL_OPTIONS}
            value={filters.interval}
            onChange={handleInterval}
          />
        </div>
      ) : (
        <Select
          aria-label="Report interval"
          className="range-interval-select"
          options={INTERVAL_OPTIONS}
          value={filters.interval}
          onChange={handleInterval}
        />
      )}

      <Tooltip title="Refresh data">
        <Button
          aria-label="Refresh data"
          icon={<ReloadOutlined />}
          onClick={filters.refresh}
        />
      </Tooltip>
    </div>
  )
}
