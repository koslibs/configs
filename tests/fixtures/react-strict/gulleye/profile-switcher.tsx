import { useApi } from '@koslibs/api';
import { Popover } from '@koslibs/components/Popover';
import { TypographyText } from '@koslibs/components/Typography';
import { ChevronDownIcon } from '@koslibs/icons/ChevronDownIcon';
import cn from 'classnames';
import { getDefaultStore, Provider, useAtom, useAtomValue } from 'jotai';
import React, { useEffect, useState } from 'react';

import { profilesApi } from '../../../../api/profiles-api';
import { sidebarCompactAtom } from '../../../../global-atoms/layout/sidebar-compact';
import { currentProfileAtom } from '../../../../global-atoms/users/current-profile-id';
import { profileSwitchingAtom } from '../../../../global-atoms/users/profile-switching';
import { PROFILE_AVATARS } from '../../../../lib/profiles/avatar-colors';
import { ProfilesPopover } from '../profiles-popover';

import styles from './index.module.css';

export const ProfileSwitcher = () => {
    const [open, setOpen] = useState(false);
    const [anchorElement, setAnchorElement] = useState<HTMLButtonElement | null>(null);
    const [changeProfileError, setChangeProfileError] = useState(false);
    const [changeProfileId, setChangeProfileId] = useState<number | null>(null);

    const [currentProfile, setCurrentProfile] = useAtom(currentProfileAtom, {
        store: getDefaultStore(),
    });
    const [profileSwitching, setProfileSwitching] = useAtom(profileSwitchingAtom, {
        store: getDefaultStore(),
    });

    const compact = useAtomValue(sidebarCompactAtom);

    const { setCurrentProfileFetch, setCurrentProfileLoading } = useApi(
        profilesApi.setCurrentProfile,
        {
            onSuccess(data) {
                setChangeProfileError(false);
                setCurrentProfile(data);
                setOpen(false);
            },
            onError() {
                setChangeProfileError(true);
            },
        }
    );

    // Только компонент со своим активным запросом может снять общую блокировку.
    useEffect(() => {
        if (!setCurrentProfileLoading) {
            return;
        }

        setProfileSwitching(true);

        return () => setProfileSwitching(false);
    }, [setCurrentProfileLoading, setProfileSwitching]);

    const handleSelectProfile = (profileId: number) => {
        if (
            profileSwitching ||
            setCurrentProfileLoading ||
            profileId === currentProfile.profileId
        ) {
            return;
        }

        setChangeProfileError(false);
        setChangeProfileId(profileId);
        void setCurrentProfileFetch({ id: profileId });
    };

    const handleToggle = () => {
        setOpen((prevOpen) => !prevOpen);
    };

    const handleClose = () => {
        setOpen(false);
    };

    return (
        <React.Fragment>
            <button
                type="button"
                ref={setAnchorElement}
                onClick={handleToggle}
                className={cn(styles.button, { [styles.compact]: compact })}
                data-test-id="profile-switcher-button"
                title={currentProfile.name}
            >
                <span
                    className={styles.color}
                    style={{ backgroundColor: PROFILE_AVATARS[currentProfile.avatar].color }}
                />
                <TypographyText
                    size={compact ? 10 : 13}
                    weight="semibold"
                    rowLimit={1}
                    className={styles.label}
                >
                    {currentProfile.name}
                </TypographyText>
                <ChevronDownIcon
                    width={16}
                    height={16}
                    strokeWidth={2}
                    data-test-id="profile-switcher-chevron"
                    className={cn(styles.chevron, { [styles.openChevron]: open })}
                />
            </button>
            <Popover
                open={open}
                position={compact ? 'right-start' : 'bottom-start'}
                anchorElement={anchorElement}
                onClose={handleClose}
                offset={[0, 8]}
                className={styles.popover}
                dataTestId="profiles-popover"
            >
                <Provider>
                    <ProfilesPopover
                        onClose={handleClose}
                        onSelectProfile={handleSelectProfile}
                        loadingProfileId={setCurrentProfileLoading ? changeProfileId : null}
                        changeProfileError={changeProfileError}
                    />
                </Provider>
            </Popover>
        </React.Fragment>
    );
};
