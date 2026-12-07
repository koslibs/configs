import { Chips, type ChipsProps } from '@koslibs/components/Chips';
import { DatepickerPanel, type DatepickerPanelProps } from '@koslibs/components/Datepicker';
import { Input, type InputProps } from '@koslibs/components/Input';
import { Popover } from '@koslibs/components/Popover';
import { SearchIcon } from '@koslibs/icons/SearchIcon';
import { useAtom, useAtomValue } from 'jotai';
import { useEffect, useState } from 'react';

import { formatDateRange } from '../../../../lib/date';
import { dateFilterAtom, filtersDisabledAtom, searchAtom } from '../../atoms/filters-atom';
import { AdvancedFilters } from '../advanced-filters';

import styles from './index.module.css';

const chipsItems = [
    { value: 'all', label: 'All' },
    { value: 'yesterday', label: 'Yesterday' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' },
];

export const TournamentsFilters = () => {
    const disabled = useAtomValue(filtersDisabledAtom);
    const [dateFilter, setDateFilter] = useAtom(dateFilterAtom);
    const [search, setSearch] = useAtom(searchAtom);

    const [dateAnchor, setDateAnchor] = useState<HTMLButtonElement | null>(null);
    const [dateOpen, setDateOpen] = useState(false);

    useEffect(() => {
        if (disabled) {
            setDateOpen(false);
        }
    }, [disabled]);

    const dateRange = dateFilter.period === 'custom' ? dateFilter.range : null;

    const handleChangePeriod: Extract<ChipsProps, { multiselect?: false }>['onChange'] = (
        _,
        { value }
    ) => {
        if (value === 'all' || value === 'yesterday' || value === 'week' || value === 'month') {
            setDateFilter({ period: value });
        }
    };

    const handleCloseDate = () => {
        setDateOpen(false);
    };

    const handleToggleDate = () => {
        setDateOpen((open) => !open);
    };

    const handleApplyDate: Extract<DatepickerPanelProps, { mode: 'range' }>['onChange'] = (
        _,
        { value }
    ) => {
        if (!value) return;

        setDateFilter({ period: 'custom', range: value });
        handleCloseDate();
    };

    const handleChangeSearch: InputProps['onChange'] = (event) => {
        setSearch(event.target.value);
    };

    const handleClearSearch = () => {
        setSearch('');
    };

    return (
        <div className={styles.filters}>
            <div className={styles.period}>
                <Chips
                    aria-label="Tournament period"
                    items={chipsItems}
                    value={dateFilter.period === 'custom' ? null : dateFilter.period}
                    disabled={disabled}
                    onChange={handleChangePeriod}
                />

                <button
                    ref={setDateAnchor}
                    type="button"
                    className={styles.rangeChip}
                    data-selected={Boolean(dateRange)}
                    disabled={disabled}
                    onClick={handleToggleDate}
                >
                    {dateRange ? formatDateRange(dateRange) : 'Custom range'}
                </button>

                <Popover
                    open={dateOpen && !disabled}
                    anchorElement={dateAnchor}
                    offset={[0, 8]}
                    onClose={handleCloseDate}
                >
                    <DatepickerPanel
                        mode="range"
                        value={dateRange}
                        onChange={handleApplyDate}
                        onCancel={handleCloseDate}
                    />
                </Popover>
            </div>

            <div className={styles.actions}>
                <Input
                    placeholder="Search tournaments or ID"
                    leftAddon={<SearchIcon />}
                    size={40}
                    maxLength={200}
                    clear={true}
                    value={search}
                    disabled={disabled}
                    onChange={handleChangeSearch}
                    onClear={handleClearSearch}
                />

                <AdvancedFilters />
            </div>
        </div>
    );
};
