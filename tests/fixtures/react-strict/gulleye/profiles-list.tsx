import { Button } from '@koslibs/components/Button';
import { Input, type InputProps } from '@koslibs/components/Input';
import { Space } from '@koslibs/components/Space';
import { SearchIcon } from '@koslibs/icons/SearchIcon';
import { getDefaultStore, useAtom, useAtomValue } from 'jotai';
import { useEffect, useMemo, useRef } from 'react';

import { ScrollWrapper } from '../../../../components/scroll-wrapper';
import { currentProfileAtom } from '../../../../global-atoms/users/current-profile-id';
import { profileSwitchingAtom } from '../../../../global-atoms/users/profile-switching';
import { filteredProfilesAtom, searchAtom, showSearchAtom } from '../../atoms/profiles-atom';
import { ErrorCard } from '../error-card';
import { ProfileCard } from '../profile-card';

import styles from './index.module.css';

type Props = {
    onSelectProfile: (profileId: number) => void;
    loadingProfileId: number | null;
    changeProfileError: boolean;
};

export const ProfilesList = ({ onSelectProfile, loadingProfileId, changeProfileError }: Props) => {
    const listRef = useRef<HTMLDivElement>(null);
    const [search, setSearch] = useAtom(searchAtom);
    const currentProfile = useAtomValue(currentProfileAtom, {
        store: getDefaultStore(),
    });

    const filteredProfiles = useAtomValue(filteredProfilesAtom);
    const profiles = useMemo(
        () =>
            [...filteredProfiles].sort(
                (first, second) =>
                    Number(second.profileId === currentProfile.profileId) -
                    Number(first.profileId === currentProfile.profileId)
            ),
        [filteredProfiles, currentProfile.profileId]
    );
    const showSearch = useAtomValue(showSearchAtom);
    const switching = useAtomValue(profileSwitchingAtom, { store: getDefaultStore() });

    useEffect(() => {
        if (listRef.current) {
            listRef.current.scrollTop = 0;
        }
    }, [search]);

    const handleSearchChange: InputProps['onChange'] = (event) => {
        setSearch(event.target.value);
    };

    const handleClear = () => {
        setSearch('');
    };

    if (!showSearch && profiles.length === 0 && !changeProfileError) {
        return null;
    }

    return (
        <div className={styles.wrapper}>
            {showSearch && (
                <Input
                    dataTestId="profiles-search"
                    view="primary"
                    size={40}
                    leftAddon={<SearchIcon />}
                    placeholder="Search profiles"
                    value={search}
                    disabled={switching}
                    onChange={handleSearchChange}
                    className={styles.search}
                />
            )}

            {profiles.length > 0 && (
                <ScrollWrapper
                    ref={listRef}
                    className={styles.list}
                    hideScrollbar={true}
                    data-test-id="profiles-list"
                >
                    <Space direction="vertical" size={4} fullWidth={true}>
                        {profiles.map((profile) => (
                            <ProfileCard
                                key={profile.profileId}
                                profile={profile}
                                selected={profile.profileId === currentProfile.profileId}
                                loading={profile.profileId === loadingProfileId}
                                disabled={switching}
                                onClick={() => onSelectProfile(profile.profileId)}
                            />
                        ))}
                    </Space>
                </ScrollWrapper>
            )}

            {showSearch && profiles.length === 0 && (
                <ErrorCard
                    dataTestId="profiles-search-empty"
                    title="No profiles found"
                    subtitle="Please try another query"
                    Button={
                        <Button
                            dataTestId="profiles-clear-search"
                            view="secondary"
                            block={true}
                            size={40}
                            onClick={handleClear}
                        >
                            Clear search
                        </Button>
                    }
                />
            )}

            {changeProfileError && (
                <ErrorCard
                    dataTestId="profile-switch-error"
                    title="Couldn't switch profile"
                    subtitle={`${currentProfile.name} is still your current profile.`}
                />
            )}
        </div>
    );
};
