/* eslint-disable prettier/prettier */
/**
 * PMProjectDetail — "Project details" for one PM Directory listing.
 * Opened from PMDirectoryScreen's list rows: navigate('PMProjectDetail', {listing}).
 *
 * Figma (390 wide), specs received 2026-12-04:
 *  - Sub-header: 56 tall, padding 10/16, back button left, title centred —
 *    Dark Blue #0C4D91, Heading/H3 (Runda 16/20, 500, +0.08).
 *  - Card: radius 8, white, Drop Shadow - Boxes (0 0 10 rgba(0,0,0,.15)),
 *    padding 16, 16 between blocks.
 *  - Project title: Navy #192546, Heading/H2 (18, 700, +0.09).
 *  - Member: 32x32 round avatar on #EEF7FC; name Heading/H5 (12, 500, navy);
 *    "Job title · Country" Caption (12/16, 400, Dark Grey #7C86A1).
 *  - Field rows: 16px icon + label (Caption, Dark Grey), 4 gap, value
 *    Body M (14/18, 400, navy), one line with ellipsis.
 *  - "Description": Heading/H4 (14, 500, navy); text Body M, clamped to 4
 *    lines with ellipsis; "Read more" Light Blue #46B0E3, Action/Action L
 *    (14, 500).
 *  - "View ProjectProfile": 40 tall, padding 12/16, radius 50, Dark Blue.
 *  - Comments: "Comments" H4 navy + count Body M Dark Grey; "Sort by:" Body M
 *    Dark Grey + current sort H4 navy + 16px Dark Blue chevron. Composer:
 *    37px avatar, input padding 10/16 radius 5 border #C5C6CC, Post 36 tall
 *    padding 12/16 radius 5 Dark Blue. Comment avatars 38px. Thread elbow
 *    1.5px #D3DAE6, 25 wide, 10 bottom-left radius.
 *
 * Fonts: named weight files only (Runda-Medium / -Bold / -Normal), never
 * fontFamily 'Runda' + fontWeight — that combination renders wrong on Android.
 *
 * Data: the listing itself comes in as a route param (every field the screen
 * shows is already in the directory response, so there's no detail request).
 * Comments: GET/POST .../pm-directory/projects/{uid}-{slot}/comments,
 * confirmed live by the backend dev 2026-12-04 (see pmDirectoryApi.ts). The
 * list's `comment_count` seeds the count before the comments arrive. Liking a
 * comment uses the feed's BuddyBoss favorite endpoint (feedApi.toggleLike).
 *
 * Not in the received specs, so matched to the screenshot by eye: comment
 * name/meta/action text. (Year icon: exact Figma path, received 2026-12-08.)
 * "View ProjectProfile" opens the member's profile (MemberProfile) —
 * confirmed 2026-12-08.
 *
 * `gap` is unreliable on Android/Hermes in this codebase, so spacing uses
 * explicit margins.
 */
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
  Keyboard,
  KeyboardAvoidingView,
} from 'react-native';
import Svg, {Path, Ellipse} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import AppHeader from '../components/AppHeader';
import ProfileDrawer from '../components/ProfileDrawer';
import ConfirmPopup from '../components/ConfirmPopup';
import BackButton from '../components/BackButton';
import {SortSheet} from '../components/forumStyleControls';
import ReportModal from '../components/ReportModal';
import {AuthorOptionsSheet, blockAuthor} from '../components/AuthorOptionsSheet';
import {BlockMemberSheet} from '../components/MemberModeration';
import SuccessToast from '../components/SuccessToast';
import {submitReport} from '../api/reportApi';
import {getCurrentUserId} from '../api/forumsApi';
import {drawerCache} from '../api/drawerCache';
import {
  PMListing,
  PMComment,
  PMCommentSort,
  COMMENT_SORTS,
  flagEmoji,
  getProjectComments,
  postProjectComment,
  deleteProjectComment,
  getProjectByKey,
  toggleCommentFavorite,
  getPMDirectory,
} from '../api/pmDirectoryApi';

const NAVY = '#192546'; // IPM Color Palette / Navy Blue
const DARK_BLUE = '#0C4D91'; // IPM Color Palette / Dark Blue
const LIGHT_BLUE = '#46B0E3';
const DARK_GREY = '#7C86A1'; // IPM Color Palette / Dark Grey
const GREY = '#8F9098';
const HAIRLINE = '#E8E9F1'; // Neutral Light / Medium
const INPUT_BORDER = '#C5C6CC';
const AVATAR_BG = '#EEF7FC';

// ─── Field icons — exact Figma paths (16x16, navy stroke) ───────────────────
const IconSvg = ({children}: {children: React.ReactNode}) => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">{children}</Svg>
);
const stroke = (w: number) => ({stroke: NAVY, strokeWidth: w, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const});

const ProjectTypeIcon = () => (
  <IconSvg>
    <Path d="M10.6673 13.332V2.66536C10.6673 2.31174 10.5268 1.9726 10.2768 1.72256C10.0267 1.47251 9.68761 1.33203 9.33398 1.33203H6.66732C6.3137 1.33203 5.97456 1.47251 5.72451 1.72256C5.47446 1.9726 5.33398 2.31174 5.33398 2.66536V13.332" {...stroke(1.75)} />
    <Path d="M2.66732 4H13.334C14.0704 4 14.6673 4.59695 14.6673 5.33333V12C14.6673 12.7364 14.0704 13.3333 13.334 13.3333H2.66732C1.93094 13.3333 1.33398 12.7364 1.33398 12V5.33333C1.33398 4.59695 1.93094 4 2.66732 4Z" {...stroke(1.75)} />
  </IconSvg>
);
const IndustryIcon = () => (
  <IconSvg>
    <Path d="M2 13.9987V7.33203L5.33333 9.33203V7.33203L8.66667 9.33203V7.33203L12 9.33203V3.33203H14V13.9987H2Z" {...stroke(1.5)} />
    <Path d="M4.66602 11.332H5.99935M7.99935 11.332H9.33268" {...stroke(1.5)} />
  </IconSvg>
);
const RoleIcon = () => (
  <IconSvg>
    <Path d="M11.3327 5.33333C11.3327 7.17428 9.8403 8.66667 7.99935 8.66667C6.1584 8.66667 4.66602 7.17428 4.66602 5.33333C4.66602 3.49238 6.1584 2 7.99935 2C9.8403 2 11.3327 3.49238 11.3327 5.33333Z" {...stroke(1.75)} />
    <Path d="M13.3327 14.0013C13.3327 12.5868 12.7708 11.2303 11.7706 10.2301C10.7704 9.22987 9.41384 8.66797 7.99935 8.66797C6.58486 8.66797 5.22831 9.22987 4.22811 10.2301C3.22792 11.2303 2.66602 12.5868 2.66602 14.0013" {...stroke(1.75)} />
  </IconSvg>
);
// Year — exact Figma path (2026-12-08).
const YearIcon = () => (
  <IconSvg>
    <Path d="M4.33337 3.33203H11.6667C12.7713 3.33203 13.6667 4.22746 13.6667 5.33203V11.6654C13.6667 12.7699 12.7713 13.6654 11.6667 13.6654H4.33337C3.2288 13.6654 2.33337 12.7699 2.33337 11.6654V5.33203C2.33337 4.22746 3.2288 3.33203 4.33337 3.33203Z" {...stroke(1.8)} />
    <Path d="M2.33337 6.66667H13.6667M5.33337 2V4.66667M10.6667 2V4.66667" {...stroke(1.8)} />
  </IconSvg>
);
const ApproachIcon = () => (
  <IconSvg>
    <Path d="M14.3327 8.0013C14.3327 11.4991 11.4972 14.3346 7.99935 14.3346C4.50155 14.3346 1.66602 11.4991 1.66602 8.0013C1.66602 4.5035 4.50155 1.66797 7.99935 1.66797C11.4972 1.66797 14.3327 4.5035 14.3327 8.0013Z" {...stroke(1.75)} />
    <Path d="M10.5334 5.46484L9.2668 9.26484L5.4668 10.5315L6.73347 6.73151L10.5334 5.46484Z" {...stroke(1.75)} />
  </IconSvg>
);
const OrganisationIcon = () => (
  <IconSvg>
    <Path d="M2.66602 14V3.33333C2.66602 2.97971 2.80649 2.64057 3.05654 2.39052C3.30659 2.14048 3.64573 2 3.99935 2H9.33268C9.6863 2 10.0255 2.14048 10.2755 2.39052C10.5256 2.64057 10.666 2.97971 10.666 3.33333V14" {...stroke(1.65)} />
    <Path d="M10.666 6H12.666C12.8428 6 13.0124 6.07024 13.1374 6.19526C13.2625 6.32029 13.3327 6.48986 13.3327 6.66667V14" {...stroke(1.65)} />
    <Path d="M1.33398 14H14.6673" {...stroke(1.65)} />
    <Path d="M5.33398 4.66797H8.00065M5.33398 7.33464H8.00065M5.33398 10.0013H8.00065" {...stroke(1.65)} />
  </IconSvg>
);
const BudgetIcon = () => (
  <IconSvg>
    <Path d="M10.3179 8.59375L11.3279 14.2778C11.3392 14.3447 11.3298 14.4135 11.3009 14.4749C11.2721 14.5364 11.2252 14.5875 11.1665 14.6216C11.1078 14.6557 11.0401 14.671 10.9724 14.6656C10.9047 14.6601 10.8404 14.6341 10.7879 14.5911L8.40117 12.7997C8.28595 12.7137 8.14599 12.6672 8.00217 12.6672C7.85835 12.6672 7.71839 12.7137 7.60317 12.7997L5.2125 14.5904C5.16005 14.6334 5.09574 14.6593 5.02817 14.6648C4.96059 14.6702 4.89295 14.655 4.83428 14.621C4.77561 14.587 4.72869 14.536 4.69978 14.4746C4.67088 14.4133 4.66136 14.3446 4.6725 14.2778L5.68184 8.59375" {...stroke(1.75)} />
    <Path d="M12 5.33203C12 7.54117 10.2091 9.33203 8 9.33203C5.79086 9.33203 4 7.54117 4 5.33203C4 3.12289 5.79086 1.33203 8 1.33203C10.2091 1.33203 12 3.12289 12 5.33203Z" {...stroke(1.75)} />
  </IconSvg>
);

// Sort chevron — exact Figma path (alpha mask over #0C4D91, drawn as the shape).
const SortChevron = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path
      d="M4.14399 6.14375C4.048 6.23975 4 6.35708 4 6.49574C4 6.63441 4.048 6.75174 4.14399 6.84774L7.48786 10.1917C7.58386 10.2877 7.70119 10.3357 7.83985 10.3357C7.97851 10.3357 8.09584 10.2877 8.19184 10.1917L11.5204 6.84774C11.6164 6.75174 11.6644 6.63441 11.6644 6.49574C11.6644 6.35708 11.6164 6.23975 11.5204 6.14375C11.4244 6.04775 11.307 5.99976 11.1684 5.99976C11.0297 5.99976 10.9124 6.04775 10.8164 6.14375L7.83985 9.11968L4.84797 6.14375C4.75197 6.04775 4.63464 5.99976 4.49598 5.99976C4.35732 5.99976 4.23999 6.04775 4.14399 6.14375Z"
      fill={DARK_BLUE}
    />
  </Svg>
);

// Comment like — the feed's comment-like icons (FeedScreen), per design:
// grey outline thumb, filled Dark Blue thumb once liked.
const CommentLikeIcon = ({color = '#192546'}: {color?: string}) => (
  <Svg width={16} height={15} viewBox="0 0 16 15" fill="none">
    <Path fillRule="evenodd" clipRule="evenodd" d="M1.05502 13.1086V6.58685C1.05502 6.25225 1.2968 6.10725 1.63045 6.10725H3.51674C3.86051 6.10725 4.12411 6.21462 4.12411 6.55491V13.1406C4.12411 13.3684 3.91633 13.5242 3.67661 13.5242H1.47058C1.27466 13.5242 1.05502 13.3047 1.05502 13.1086ZM9.46295 5.8835C9.46295 6.52566 10.2005 6.39504 10.486 6.39504C11.0082 6.39504 11.5303 6.39504 12.0526 6.39504C12.6704 6.39504 12.9762 6.36785 13.3959 6.58622C14.2939 7.05333 13.9979 7.78387 13.8979 8.36831L13.2591 11.7576C13.1611 12.2644 13.0426 12.8405 12.6693 13.2138C12.6029 13.2802 12.4549 13.3911 12.3733 13.4293C12.2725 13.4766 12.1078 13.5242 11.9566 13.5242H6.39402C5.89845 13.5242 5.48084 13.1301 5.32002 12.7759C5.11968 12.3356 5.17913 11.7135 5.17913 11.0946V7.45007C5.25993 7.4284 5.49744 7.21351 5.57113 7.13871C5.7019 7.0062 5.80784 6.93457 5.93846 6.80269C6.18482 6.55412 6.40983 6.331 6.65809 6.08385L7.64828 4.96384C7.703 4.90264 7.75328 4.83338 7.80483 4.76887C8.29075 4.15865 8.74062 3.56062 9.17531 2.9104C9.37471 2.61202 10.1317 1.37436 10.1982 1.08815C10.7854 1.10111 11.0295 1.6321 11.0295 2.20705C11.0295 2.96954 10.5773 4.05287 10.2049 4.64331L9.67753 5.42667C9.58265 5.55223 9.46295 5.68316 9.46295 5.8835ZM5.11525 6.13935C4.99317 5.61564 4.38786 5.08433 3.74049 5.08433H1.4067C0.99873 5.08433 0.595664 5.35077 0.391048 5.5712C0.145002 5.83638 0 6.21225 0 6.71478V12.9807C0 13.9135 0.665873 14.5792 1.59851 14.5792H3.54868C4.12696 14.5792 4.59106 14.3884 4.89134 13.9398C5.09564 14.0765 5.12774 14.2034 5.58489 14.3972C5.85939 14.5136 6.20727 14.5792 6.58583 14.5792H11.7967C13.9618 14.5792 14.1769 12.4975 14.4587 11.0389L14.7834 9.28576C14.828 9.03561 15.1 7.73137 15.0891 7.51664C15.0312 6.38034 14.1364 5.56409 13.0584 5.38904C12.595 5.31393 11.5314 5.37196 10.9976 5.37196L11.8492 3.50638C11.879 3.40565 11.9009 3.35822 11.9253 3.26271C11.9663 3.103 11.9952 2.93317 12.0256 2.75559C12.0852 2.40787 12.0931 1.98504 12.0188 1.63337C11.7877 0.540869 11.0584 0.112028 10.0004 0.00450195C9.5409 -0.0423036 9.4269 0.285177 9.31241 0.553835C8.83344 1.67701 7.36365 3.78294 6.4821 4.72491C6.41458 4.79717 6.38896 4.81536 6.32998 4.89252C6.1883 5.07816 5.24586 6.05175 5.11525 6.13935Z" fill={color} />
  </Svg>
);

const CommentLikedIcon = () => (
  <Svg width={16} height={15} viewBox="0 0 16 15" fill="none">
    <Path fillRule="evenodd" clipRule="evenodd" d="M0.5 6.83845V14.3111C0.5 14.5357 0.751633 14.7872 0.976275 14.7872H3.50371C3.77841 14.7872 4.01654 14.6087 4.01654 14.3478V6.8019C4.01654 6.41189 3.71435 6.28906 3.32058 6.28906H1.15941C0.777087 6.28906 0.5 6.45511 0.5 6.83845Z" fill="#084D92" />
    <Path fillRule="evenodd" clipRule="evenodd" d="M5.08905 12.0026L5.08922 7.93055C5.08922 7.70351 5.59283 7.34972 5.79766 7.17326C5.86274 7.11722 5.92783 7.06102 5.99889 6.98944C6.24284 6.74328 6.46851 6.5188 6.70887 6.27981L6.8223 6.16689L7.95319 4.88789C7.9918 4.8445 8.03212 4.79256 8.07209 4.74097L8.12727 4.67025C8.40658 4.31953 8.6741 3.97411 8.93171 3.62647C9.19137 3.2761 9.44352 2.92026 9.69122 2.5499C9.82789 2.34542 10.1981 1.74717 10.487 1.2328C10.6694 0.907537 10.8168 0.621567 10.8436 0.506427L10.844 0.506598C10.8582 0.445611 10.9133 0.400683 10.9784 0.401879C11.337 0.409908 11.5994 0.565193 11.7777 0.80538C11.9751 1.07102 12.0641 1.43899 12.0641 1.81943C12.0641 2.22942 11.9554 2.71424 11.7957 3.1859C11.604 3.75255 11.3372 4.30399 11.098 4.68306L10.4958 5.57753C10.4933 5.5818 10.4905 5.58607 10.4875 5.59017L10.4506 5.63783C10.3636 5.75041 10.2693 5.87255 10.2693 6.03194C10.2693 6.43612 10.6229 6.49455 10.9246 6.49455C11.0117 6.49455 11.0852 6.49096 11.1503 6.48788C11.2123 6.48481 11.268 6.48208 11.3056 6.48208L13.3101 6.48191C13.9041 6.479 14.2427 6.47746 14.7024 6.71663C15.6913 7.231 15.536 7.98163 15.399 8.64359C15.3814 8.72833 15.3642 8.81135 15.3488 8.90189C15.0609 10.0415 14.8149 11.6048 14.6161 12.7878C14.5592 13.0825 14.4962 13.3976 14.3913 13.6986C14.2837 14.0075 14.1332 14.2971 13.9032 14.527C13.8607 14.5695 13.7894 14.628 13.7162 14.6814C13.6485 14.7306 13.5781 14.7757 13.5253 14.8005C13.4546 14.8336 13.3605 14.8666 13.2594 14.8897C13.1722 14.9095 13.0793 14.9225 12.9906 14.9225H6.61679C6.32723 14.9225 6.06005 14.8183 5.83643 14.6625C5.57523 14.4805 5.37195 14.2256 5.26261 13.9849C5.06411 13.5481 5.07419 12.9859 5.08478 12.3993C5.08683 12.2819 5.08905 12.1636 5.08905 12.0026Z" fill="#084D92" />
  </Svg>
);

// Comment "Reply" — exact Figma path (2026-12-08), 18×15.
const CommentReplyIcon = () => (
  <Svg width={18} height={15} viewBox="0 0 18 15" fill="none">
    <Path fillRule="evenodd" clipRule="evenodd" d="M3.08712 6.5606L4.86194 4.80186C4.92174 4.75179 4.93683 4.75038 4.99705 4.69241L5.68926 3.99837C5.7815 3.90556 5.85273 3.86424 5.94807 3.76791C6.08375 3.63068 6.74634 2.95285 6.91954 2.83678C6.91954 3.18133 6.87652 4.55631 6.93477 4.77859C7.01558 5.08633 7.28355 5.12173 7.57169 5.12018C7.91286 5.11835 8.22836 5.11595 8.53554 5.16193C9.09349 5.24556 9.62675 5.3409 10.1427 5.53906C11.1151 5.91253 11.7117 6.26597 12.4728 6.90543C12.5376 6.95987 12.5579 6.96636 12.6211 7.02884C13.4028 7.80229 13.7689 8.22851 14.3127 9.30561C14.4419 9.56145 14.8033 10.4641 14.8291 10.7735L13.9933 9.9785C13.7967 9.79121 13.2595 9.41365 13.0571 9.28375C11.8858 8.5316 10.2874 8.00101 8.84935 8.00101H7.30006C7.13998 8.00101 6.98244 8.16363 6.94097 8.29437C6.89753 8.43132 6.91954 10.0603 6.91954 10.2843L3.08712 6.5606ZM15.9162 12.2141V12.479C15.9058 12.6811 15.8468 12.8626 15.5695 12.9297C15.1821 13.0235 15.0368 12.5799 14.8072 12.2358C14.3738 11.5861 13.9895 11.149 13.4097 10.6436C12.2189 9.60588 10.5225 8.87079 8.46883 8.87079H7.81653V11.2356C7.81653 11.4038 7.77775 11.5323 7.68918 11.6246C7.39991 11.9264 7.14505 11.7473 6.92631 11.5278L5.41734 10.0741C5.17758 9.84339 4.8247 9.43805 4.59777 9.26288C4.36986 9.08686 4.13108 8.81395 3.92291 8.60578C3.86212 8.545 3.82108 8.5024 3.76043 8.44218L3.25707 7.96717C3.1417 7.8518 3.04608 7.75646 2.93085 7.64095L2.26501 7.00219C2.07743 6.81475 2 6.79218 2 6.53338C2 6.25285 2.3076 6.06372 2.48277 5.90181L3.39275 5.01779C3.7184 4.73106 3.94336 4.44983 4.31683 4.12093C4.38156 4.06395 4.43135 4.00683 4.49369 3.94449C4.83754 3.60064 5.82466 2.61197 6.15046 2.33962C6.37696 2.15021 6.75057 1.68464 7.05451 1.44967C7.42064 1.16647 7.81653 1.40384 7.81653 1.8584V4.22304C8.96529 4.22304 10.3163 4.58635 11.0871 4.97519C11.3734 5.11962 11.4212 5.11538 11.7525 5.31538C11.8147 5.35303 11.865 5.37503 11.9262 5.4134C11.9856 5.45049 12.0111 5.47136 12.0752 5.50916C12.2926 5.63765 12.7441 5.98192 12.9423 6.13706C13.1544 6.30306 13.528 6.68669 13.7218 6.87948L14.183 7.42403C15.1549 8.60451 15.9162 10.5661 15.9162 12.2141Z" fill="#192647" />
  </Svg>
);

// Comment "•••" — exact Figma (2026-12-08): three r 2.28 dots, #E8E9F1, 21×5.
const MoreDotsIcon = () => (
  <Svg width={21} height={5} viewBox="0 0 21 5" fill="none">
    <Ellipse cx={2.28261} cy={2.28244} rx={2.28261} ry={2.28244} fill="#E8E9F1" />
    <Ellipse cx={10.5} cy={2.28244} rx={2.28261} ry={2.28244} fill="#E8E9F1" />
    <Ellipse cx={18.7174} cy={2.28244} rx={2.28261} ry={2.28244} fill="#E8E9F1" />
  </Svg>
);

// ─── Small pieces ───────────────────────────────────────────────────────────
const initialsOf = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

const Avatar = ({uri, name, initials, size = AVATAR}: {uri?: string; name: string; initials?: string; size?: number}) => {
  const dim = {width: size, height: size, borderRadius: size / 2};
  return uri ? (
    <Image source={{uri}} style={[s.avatar, dim]} resizeMode="cover" />
  ) : (
    <View style={[s.avatar, dim, s.avatarFallback]}>
      <Text style={s.avatarInitials}>{initials || initialsOf(name) || '?'}</Text>
    </View>
  );
};

const Field = ({icon, label, value, last}: {icon: React.ReactNode; label: string; value: string; last?: boolean}) => (
  <View style={[s.field, !last && s.fieldDivider]}>
    <View style={s.fieldLabelRow}>
      {icon}
      <Text style={s.fieldLabel}>{label}</Text>
    </View>
    <Text style={s.fieldValue} numberOfLines={1}>{value}</Text>
  </View>
);

// ─── Comment ────────────────────────────────────────────────────────────────
type CommentHandlers = {
  ownerId: number;
  canFavorite: boolean;
  onLike: (c: PMComment) => void;
  onReply: (c: PMComment) => void;
  onMore: (c: PMComment) => void;
  onAuthor: (c: PMComment) => void;
};

const CommentBody = ({c, h, threadLine}: {c: PMComment; h: CommentHandlers; threadLine?: boolean}) => {
  const flag = flagEmoji(c.author.cc);
  // Figma: "Job title, Company, 2 hours ago"; company is "" when the member has none.
  const meta = [c.author.title, c.author.company, c.timeAgo].filter(Boolean).join(', ');
  return (
    <View style={s.comment}>
      {threadLine && <View style={s.threadLine} />}
      <TouchableOpacity activeOpacity={0.7} onPress={() => h.onAuthor(c)}>
        <Avatar uri={c.author.avatar} name={c.author.name} initials={c.author.initials} size={COMMENT_AVATAR} />
      </TouchableOpacity>
      <View style={s.commentMain}>
        <View style={s.commentTopRow}>
          <View style={s.commentNameRow}>
            <Text style={s.commentName} numberOfLines={1} onPress={() => h.onAuthor(c)}>
              {c.author.id && c.author.id === h.ownerId ? `${c.author.name} · Author` : c.author.name}
            </Text>
            {!!flag && <Text style={s.commentFlag}>{flag}</Text>}
          </View>
          {(!c.isOwn || c.canDelete) && (
            <TouchableOpacity onPress={() => h.onMore(c)} hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
              <View style={s.moreDots}><MoreDotsIcon /></View>
            </TouchableOpacity>
          )}
        </View>
        {!!meta && <Text style={s.commentMeta} numberOfLines={1}>{meta}</Text>}
        <Text style={s.commentText}>{c.content}</Text>
        <View style={s.commentActions}>
          {h.canFavorite && (
            <TouchableOpacity style={[s.actionBtn, s.mr16]} onPress={() => h.onLike(c)} hitSlop={{top: 6, bottom: 6}}>
              {c.liked ? <CommentLikedIcon /> : <CommentLikeIcon color={NAVY} />}
              <Text style={[s.actionText, c.liked && s.actionTextActive]}>
                {c.likes > 0 ? `${c.likes} like${c.likes === 1 ? '' : 's'}` : 'Like'}
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={s.actionBtn} onPress={() => h.onReply(c)} hitSlop={{top: 6, bottom: 6}}>
            <CommentReplyIcon />
            <Text style={s.actionText}>{'Reply'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

// Figma (Project details · comments): a thread with one reply shows it; a
// thread with two or more starts collapsed behind "View N replies".
const CommentThread = ({
  c,
  h,
  expanded,
  onExpand,
}: {
  c: PMComment;
  h: CommentHandlers;
  expanded: boolean;
  onExpand: (id: number) => void;
}) => {
  const collapsed = c.replies.length > 1 && !expanded;
  return (
    <View style={s.thread}>
      <CommentBody c={c} h={h} threadLine={c.replies.length > 0} />
      {collapsed ? (
        <View style={s.replyWrap}>
          <View style={[s.replyElbow, s.viewRepliesElbow]} />
          <TouchableOpacity onPress={() => onExpand(c.id)} hitSlop={{top: 8, bottom: 8, right: 8}}>
            <Text style={s.viewReplies}>{`View ${c.replies.length} replies`}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        c.replies.map((r, i) => (
          <View key={r.id} style={s.replyWrap}>
            {i < c.replies.length - 1 && <View style={s.replyRail} />}
            <View style={s.replyElbow} />
            <CommentBody c={r} h={h} />
          </View>
        ))
      )}
    </View>
  );
};

// ─── Screen ─────────────────────────────────────────────────────────────────
const PMProjectDetailScreen = ({navigation, route}: any) => {
  // Starts from the listing passed in; refreshed from the directory whenever
  // the screen comes back into focus (e.g. after "Edit project").
  const [listing, setListing] = useState<PMListing | undefined>(route?.params?.listing);
  const insets = useSafeAreaInsets();

  // Opened from a Feed project post: only the key ("{uid}-{slot}") is known,
  // so load the listing from the directory.
  const projectKey: string | undefined = route?.params?.projectKey;
  const [listingLoading, setListingLoading] = useState(!listing && !!projectKey);
  useEffect(() => {
    if (listing || !projectKey) return;
    let alive = true;
    getProjectByKey(projectKey)
      .then(l => {
        if (alive && l) setListing(l);
      })
      .catch(e => {
        if (__DEV__) console.warn('[PMProjectDetail] load by key failed', e);
      })
      .finally(() => {
        if (alive) setListingLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectKey]);

  const listingRef = useRef(listing);
  listingRef.current = listing;
  useEffect(() => {
    let first = true;
    const unsub = navigation?.addListener?.('focus', async () => {
      if (first) {
        first = false; // the initial focus already has fresh data
        return;
      }
      const cur = listingRef.current;
      if (!cur?.uid) return;
      try {
        const res = await getPMDirectory({filters: {member: String(cur.uid)}});
        const norm = (v: string) => v.trim().toLowerCase();
        // Same slot + same name, else same name (slot shifted), else same
        // slot (project renamed).
        const next =
          res.items.find(i => i.id === cur.id && norm(i.project) === norm(cur.project)) ??
          res.items.find(i => norm(i.project) === norm(cur.project)) ??
          res.items.find(i => i.id === cur.id);
        if (next) setListing(next);
      } catch (e) {
        if (__DEV__) console.warn('[PMProjectDetail] refresh failed', e);
      }
    });
    return unsub;
  }, [navigation]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [descTruncates, setDescTruncates] = useState(false);

  const [myId, setMyId] = useState<number | null>(null);
  const [comments, setComments] = useState<PMComment[]>([]);
  const [total, setTotal] = useState(listing?.commentCount ?? 0);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsError, setCommentsError] = useState('');
  const [commentable, setCommentable] = useState(true);
  const [canFavorite, setCanFavorite] = useState(false);
  const [commentsPage, setCommentsPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sort, setSort] = useState<PMCommentSort>('newest');
  const [sortOpen, setSortOpen] = useState(false);

  const [draft, setDraft] = useState('');
  // Bumped after each post to remount the input: an Android multiline
  // TextInput keeps the height of its last text after being cleared.
  const [inputKey, setInputKey] = useState(0);
  const [replyTo, setReplyTo] = useState<PMComment | null>(null);
  // Threads opened with "View N replies" (or replied to) stay open.
  const [expandedThreads, setExpandedThreads] = useState<Set<number>>(new Set());
  const expandThread = useCallback((id: number) => setExpandedThreads(prev => new Set(prev).add(id)), []);
  const [posting, setPosting] = useState(false);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const commentsY = useRef(0);

  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [optionsFor, setOptionsFor] = useState<PMComment | null>(null);
  const [showOptions, setShowOptions] = useState(false);
  const [showBlock, setShowBlock] = useState(false);
  const [reportId, setReportId] = useState<number | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const loadComments = useCallback(async () => {
    if (!listing) return;
    setCommentsLoading(true);
    setCommentsError('');
    try {
      const uid = myId ?? (await getCurrentUserId());
      if (myId == null) setMyId(uid);
      const res = await getProjectComments(listing.id, sort, uid, 1);
      setComments(res.comments);
      setTotal(res.total);
      setCommentable(res.commentable);
      setCanFavorite(res.canFavorite);
      setCommentsPage(1);
      setHasMore(res.more);
    } catch (e: any) {
      if (__DEV__) console.warn('[PMProjectDetail] comments failed', e);
      // Server messages are written for members (e.g. "This project is no
      // longer in the PMDirectory."); anything technical gets a generic line.
      const msg = String(e?.message ?? '');
      setCommentsError(/^This project/i.test(msg) ? msg : "Couldn't load comments. Tap to retry.");
    } finally {
      setCommentsLoading(false);
    }
    // myId only seeds the first call; re-running when it's set would double-fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listing?.id, sort]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  const loadMoreComments = async () => {
    if (!listing || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const res = await getProjectComments(listing.id, sort, myId, commentsPage + 1);
      setComments(prev => {
        const seen = new Set(prev.map(c => c.id));
        return [...prev, ...res.comments.filter(c => !seen.has(c.id))];
      });
      setCommentsPage(res.page);
      setHasMore(res.more);
    } catch (e) {
      if (__DEV__) console.warn('[PMProjectDetail] more comments failed', e);
    } finally {
      setLoadingMore(false);
    }
  };

  const openProfile = useCallback(
    (uid: number) => {
      if (uid) navigation?.push('MemberProfile', {userId: uid});
    },
    [navigation],
  );

  // ── Comment actions ──
  const patchComment = (id: number, patch: Partial<PMComment>) =>
    setComments(prev =>
      prev.map(c =>
        c.id === id
          ? {...c, ...patch}
          : {...c, replies: c.replies.map(r => (r.id === id ? {...r, ...patch} : r))},
      ),
    );

  const handleLike = async (c: PMComment) => {
    const before = {liked: c.liked, likes: c.likes};
    patchComment(c.id, {liked: !c.liked, likes: Math.max(0, c.likes + (c.liked ? -1 : 1))});
    try {
      // BuddyBoss favorite is a toggle: the same POST likes and unlikes.
      await toggleCommentFavorite(c.id);
    } catch {
      patchComment(c.id, before);
    }
  };

  const handleReply = (c: PMComment) => {
    // Open the thread being replied to, so the new reply shows under it.
    const root = comments.find(x => x.id === c.id || x.replies.some(r => r.id === c.id));
    if (root) expandThread(root.id);
    setReplyTo(c);
    inputRef.current?.focus();
    scrollRef.current?.scrollTo({y: Math.max(0, commentsY.current - 16), animated: true});
  };

  const handlePost = async () => {
    const text = draft.trim();
    if (!listing || !text || posting) return;
    setPosting(true);
    try {
      const parent = replyTo;
      const created = await postProjectComment(listing.id, text, parent?.id ?? 0, myId);
      setComments(prev => {
        if (parent) {
          const rootId = parent.parentId && prev.every(c => c.id !== parent.id) ? parent.parentId : parent.id;
          return prev.map(c =>
            c.id === rootId || c.replies.some(r => r.id === parent.id)
              ? {...c, replies: [...c.replies, created]}
              : c,
          );
        }
        return sort === 'oldest' ? [...prev, created] : [created, ...prev];
      });
      setTotal(t => (created.commentCount != null ? created.commentCount : t + 1));
      setDraft('');
      setReplyTo(null);
      setInputKey(k => k + 1);
      // Close the keyboard so it doesn't sit over the comments after posting
      // (blur first: Keyboard.dismiss alone can leave a multiline input
      // focused on Android), then bring the comments into view.
      inputRef.current?.blur();
      Keyboard.dismiss();
      setTimeout(() => scrollRef.current?.scrollTo({y: Math.max(0, commentsY.current - 16), animated: true}), 150);
    } catch (e: any) {
      Alert.alert('Could not post comment', e?.message === 'UNAUTHORIZED' ? 'Please sign in again.' : e?.message || 'Please try again.');
    } finally {
      setPosting(false);
    }
  };

  const openOptions = (c: PMComment) => {
    setOptionsFor(c);
    setShowOptions(true);
  };

  const handleOptionsReport = () => {
    const c = optionsFor;
    setShowOptions(false);
    // iOS can't present a Modal while the menu Modal is still dismissing.
    if (c) setTimeout(() => setReportId(c.id), 400);
  };

  const handleBlockConfirm = async () => {
    const c = optionsFor;
    setShowBlock(false);
    if (!c) return;
    const err = await blockAuthor(c.author.id, {name: c.author.name, avatarUrl: c.author.avatar, title: c.author.title});
    if (err) {
      Alert.alert('Could not block member', err);
      return;
    }
    setComments(prev =>
      prev
        .filter(x => x.author.id !== c.author.id)
        .map(x => ({...x, replies: x.replies.filter(r => r.author.id !== c.author.id)})),
    );
    setToast(`You blocked ${c.author.name}.`);
  };

  // ── Owner view (Figma "ProjectProfile · Owner", 2026-12-08) ──
  // The project's owner gets "View in PMDirectory" + "Edit project" in the
  // bottom bar, and can delete any comment on the project ("Delete comment"
  // in More Options → "Comment deleted." toast). A comment's own author can
  // delete it too.
  const isOwner = !!listing && myId != null && myId === listing.uid;
  // The server decides who may delete (can_delete on each comment).
  const canDelete = (c: PMComment | null) => !!c?.canDelete;

  // Figma "ProjectProfile · Delete comment pop-up": confirm before deleting.
  const [confirmDel, setConfirmDel] = useState(false);
  const handleOptionsDelete = async () => {
    const c = optionsFor;
    setShowOptions(false);
    if (!c || !listing) return;
    let serverCount: number | null = null;
    try {
      serverCount = await deleteProjectComment(listing.id, c.id);
    } catch (e: any) {
      // 404 = already gone: drop it locally like a successful delete.
      const msg = String(e?.message ?? '');
      if (!/404|not found|gone/i.test(msg)) {
        Alert.alert('Could not delete comment', /UNAUTHORIZED|403|forbidden/i.test(msg) ? "You can't delete this comment." : msg || 'Please try again.');
        return;
      }
    }
    // A top-level comment takes its replies with it.
    let removed = 1;
    setComments(prev => {
      const top = prev.find(x => x.id === c.id);
      if (top) {
        removed = 1 + top.replies.length;
        return prev.filter(x => x.id !== c.id);
      }
      return prev.map(x => ({...x, replies: x.replies.filter(r => r.id !== c.id)}));
    });
    setTotal(t => (serverCount != null ? serverCount : Math.max(0, t - removed)));
    if (replyTo?.id === c.id) setReplyTo(null);
    setToast('Comment deleted.');
  };

  const viewInDirectory = () => {
    if (!listing) return;
    // Opens (or returns to) the directory, filtered to this project.
    navigation?.navigate('PMDirectory', {filters: {project: listing.project}});
  };

  // ── Missing listing (deep link / bad params) ──
  if (!listing) {
    return (
      <View style={s.root}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />
        <SubHeader onBack={() => navigation?.goBack()} />
        <View style={s.centerBox}>
          {listingLoading ? (
            <ActivityIndicator color={DARK_BLUE} />
          ) : (
            <Text style={s.caption}>{'This project is no longer in the PMDirectory.'}</Text>
          )}
        </View>
        <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
      </View>
    );
  }

  const fields = [
    {key: 'type', icon: <ProjectTypeIcon />, label: 'Project type', value: listing.type},
    {key: 'industry', icon: <IndustryIcon />, label: 'Industry', value: listing.industry},
    {key: 'role', icon: <RoleIcon />, label: 'Role', value: listing.role},
    {key: 'year', icon: <YearIcon />, label: 'Year', value: listing.year},
    {key: 'approach', icon: <ApproachIcon />, label: 'Approach', value: listing.approach},
    {key: 'org', icon: <OrganisationIcon />, label: 'Organisation', value: listing.org},
    {key: 'budget', icon: <BudgetIcon />, label: 'Budget / size', value: listing.budgetLabel},
  ].filter(f => !!f.value);

  const memberMeta = [listing.title, listing.country].filter(Boolean).join(' · ');
  const firstName = listing.member.split(/\s+/)[0] || 'the member';
  const myAvatar: string = drawerCache.profile?.avatar_urls?.thumb || drawerCache.profile?.avatar_urls?.full || '';
  const handlers: CommentHandlers = {
    ownerId: listing.uid,
    canFavorite,
    onLike: handleLike,
    onReply: handleReply,
    onMore: openOptions,
    onAuthor: c => openProfile(c.author.id),
  };
  // Owner bar (Figma 2026-12-08): 16 top + 40 buttons + 8 bottom (+ safe area).
  const footerHeight = isOwner ? 16 + 40 + Math.max(insets.bottom, 8) : 40 + 12 + Math.max(insets.bottom, 12);
  const canPost = !!draft.trim() && !posting;

  return (
    <View style={s.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <AppHeader navigation={navigation} onDrawerOpen={() => setDrawerOpen(true)} />
      <SubHeader onBack={() => navigation?.goBack()} />

      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          style={s.flex}
          contentContainerStyle={[s.content, {paddingBottom: (keyboardOpen ? 0 : footerHeight) + 24}]}
          keyboardShouldPersistTaps="handled"
          // Scrolling the comments closes the keyboard.
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}>
          <View style={s.card}>
            {/* ── Title + member ── */}
            <Text style={s.h2}>{listing.project || 'Untitled project'}</Text>
            <TouchableOpacity style={[s.memberRow, s.mt8]} activeOpacity={0.7} onPress={() => openProfile(listing.uid)}>
              <Avatar uri={listing.avatar} name={listing.member} initials={listing.initials} />
              <View style={s.memberText}>
                <Text style={s.h5} numberOfLines={1}>{listing.member}</Text>
                {!!memberMeta && <Text style={s.caption} numberOfLines={1}>{memberMeta}</Text>}
              </View>
            </TouchableOpacity>

            {/* ── Fields ── */}
            {fields.length > 0 && (
              <View style={s.mt16}>
                {fields.map((f, i) => (
                  <Field key={f.key} icon={f.icon} label={f.label} value={f.value} last={i === fields.length - 1} />
                ))}
              </View>
            )}

            {/* ── Description ── */}
            {!!listing.desc && (
              <View style={s.mt16}>
                <Text style={s.h4}>{'Description'}</Text>
                {/* Invisible full-length copy, measured once to decide whether "Read more" is needed. */}
                <Text
                  style={[s.bodyM, s.measure]}
                  onTextLayout={e => setDescTruncates(e.nativeEvent.lines.length > 4)}>
                  {listing.desc}
                </Text>
                <Text style={[s.bodyM, s.mt8]} numberOfLines={descExpanded ? undefined : 4}>
                  {listing.desc}
                </Text>
                {descTruncates && (
                  <TouchableOpacity onPress={() => setDescExpanded(v => !v)} hitSlop={{top: 6, bottom: 6}}>
                    <Text style={[s.readMore, s.mt8]}>{descExpanded ? 'Show less' : 'Read more'}</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* ── Comments ── hidden for projects that can't take comments
                (added before the Feed feature, so no Feed post / activity) */}
            {(commentable || commentsLoading || !!commentsError) && (
            <View
              style={s.commentsSection}
              onLayout={e => {
                commentsY.current = e.nativeEvent.layout.y;
              }}>
              <View style={s.commentsHeader}>
                <View style={s.row}>
                  <Text style={s.h4}>{'Comments'}</Text>
                  {!commentsError && <Text style={s.count}>{` ${total}`}</Text>}
                </View>
                <TouchableOpacity style={s.row} onPress={() => setSortOpen(true)} hitSlop={{top: 8, bottom: 8}}>
                  <Text style={s.sortLabel}>{'Sort by: '}</Text>
                  <Text style={s.h4}>{COMMENT_SORTS.find(o => o.id === sort)?.label}</Text>
                  <View style={s.ml4}>
                    <SortChevron />
                  </View>
                </TouchableOpacity>
              </View>

              {/* Composer — hidden when the project doesn't take comments */}
              {commentable && replyTo && (
                <View style={[s.replyingRow, s.mt16]}>
                  <Text style={s.caption} numberOfLines={1}>{`Replying to ${replyTo.author.name}`}</Text>
                  <TouchableOpacity onPress={() => setReplyTo(null)} hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                    <Text style={s.cancelReply}>{'Cancel'}</Text>
                  </TouchableOpacity>
                </View>
              )}
              {commentable && (
              <View style={[s.composer, replyTo ? s.mt8 : s.mt16]}>
                <Avatar uri={myAvatar} name="Me" size={37} />
                <TextInput
                  key={inputKey}
                  ref={inputRef}
                  style={s.input}
                  textAlignVertical="center"
                  value={draft}
                  onChangeText={setDraft}
                  placeholder={replyTo ? `Reply to ${replyTo.author.name.split(/\s+/)[0]}…` : `Ask ${firstName} about this project…`}
                  placeholderTextColor={GREY}
                  multiline
                  maxLength={2000}
                />
                <TouchableOpacity
                  style={[s.postBtn, !canPost && s.postBtnDisabled]}
                  activeOpacity={0.8}
                  disabled={!canPost}
                  onPress={handlePost}>
                  {posting ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={s.postText}>{'Post'}</Text>}
                </TouchableOpacity>
              </View>
              )}

              {/* List */}
              {commentsLoading ? (
                <ActivityIndicator style={s.commentsLoader} color={DARK_BLUE} />
              ) : commentsError ? (
                <TouchableOpacity onPress={loadComments} style={s.commentsEmpty}>
                  <Text style={s.caption}>{commentsError}</Text>
                </TouchableOpacity>
              ) : comments.length === 0 ? (
                <View style={s.commentsEmpty}>
                  <Text style={s.caption}>
                    {`No comments yet. Be the first to ask ${firstName} about this project.`}
                  </Text>
                </View>
              ) : (
                <>
                  {comments.map(c => (
                    <CommentThread key={c.id} c={c} h={handlers} expanded={expandedThreads.has(c.id)} onExpand={expandThread} />
                  ))}
                  {hasMore && (
                    <TouchableOpacity style={s.moreBtn} activeOpacity={0.85} onPress={loadMoreComments} disabled={loadingMore}>
                      {loadingMore ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={s.moreBtnText}>{'Load More Comments'}</Text>
                      )}
                    </TouchableOpacity>
                  )}
                </>
              )}
            </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Pinned bottom bar (hidden while typing) ── */}
      {!keyboardOpen && (
        <View
          style={
            isOwner
              ? [s.ownerBar, {paddingBottom: Math.max(insets.bottom, 8)}]
              : [s.footer, {paddingBottom: Math.max(insets.bottom, 12)}]
          }>
          {isOwner ? (
            <>
              <TouchableOpacity style={s.ownerOutlineBtn} activeOpacity={0.85} onPress={viewInDirectory}>
                <Text style={s.ownerOutlineBtnText} numberOfLines={1}>{'View in PMDirectory'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.ownerFilledBtn, s.ml12]}
                activeOpacity={0.85}
                onPress={() => navigation?.navigate('EditProjectsList')}>
                <Text style={s.ownerFilledBtnText} numberOfLines={1}>{'Edit project'}</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity style={s.primaryBtn} activeOpacity={0.85} onPress={() => openProfile(listing.uid)}>
              <Text style={s.primaryBtnText}>{'View ProjectProfile'}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <SortSheet
        visible={sortOpen}
        title="Sort comments by"
        options={COMMENT_SORTS}
        selectedId={sort}
        onSelect={id => setSort(id as PMCommentSort)}
        onClose={() => setSortOpen(false)}
      />
      <AuthorOptionsSheet
        visible={showOptions}
        onClose={() => setShowOptions(false)}
        reportLabel="Report comment"
        onReport={handleOptionsReport}
        canReport={!optionsFor?.isOwn}
        canBlock={!optionsFor?.isOwn}
        authorName={optionsFor?.author.name}
        onBlock={() => {
          setShowOptions(false);
          setShowBlock(true);
        }}
        deleteLabel="Delete comment"
        onDelete={canDelete(optionsFor) ? () => { setShowOptions(false); setConfirmDel(true); } : undefined}
      />
      <ConfirmPopup
        visible={confirmDel}
        title="Delete this comment?"
        message="It will be removed from your project and from the Feed. This can't be undone."
        onCancel={() => setConfirmDel(false)}
        onConfirm={() => { setConfirmDel(false); handleOptionsDelete(); }}
      />
      <BlockMemberSheet
        visible={showBlock}
        name={optionsFor?.author.name ?? ''}
        onClose={() => setShowBlock(false)}
        onConfirm={handleBlockConfirm}
      />
      {/* Project comments are BuddyPress activity comments (each project has an activity_id). */}
      <ReportModal
        visible={reportId != null}
        noun="Comment"
        onClose={() => setReportId(null)}
        onSubmit={async (labels: string[], note: string) => {
          if (reportId != null) await submitReport('activity_comment', reportId, labels, note);
        }}
      />
      <SuccessToast visible={!!toast} variant="info" message={toast} onHide={() => setToast('')} />
      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
};

const SubHeader = ({onBack}: {onBack: () => void}) => (
  <View style={s.subHeader}>
    <BackButton onPress={onBack} style={s.backBtn} />
    <Text style={s.subHeaderTitle}>{'Project details'}</Text>
  </View>
);

// ─── Styles ─────────────────────────────────────────────────────────────────
// Figma "Drop Shadow - Boxes": 0 0 10.023px -1.822px rgba(0,0,0,0.15).
const SHADOW = Platform.select({
  ios: {shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 5, shadowOffset: {width: 0, height: 0}},
  android: {elevation: 3},
});
const FOOTER_SHADOW = Platform.select({
  ios: {shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: {width: 0, height: -2}},
  android: {elevation: 8},
});

const AVATAR = 32; // member row
const COMMENT_AVATAR = 38;
// Thread line (Figma): 1.5px #D3DAE6 down the parent avatar's centre, then a
// 25-wide elbow with a 10 bottom-left radius into the reply's avatar.
const THREAD = '#D3DAE6';
const THREAD_W = 1.5;
const RAIL_X = COMMENT_AVATAR / 2 - THREAD_W / 2;
const ELBOW_W = 25;
const REPLY_GAP = 16;

const s = StyleSheet.create({
  root: {flex: 1, backgroundColor: '#FFFFFF'},
  flex: {flex: 1},
  row: {flexDirection: 'row', alignItems: 'center'},
  mt8: {marginTop: 8},
  mt16: {marginTop: 16},
  ml4: {marginLeft: 4},
  ml16: {marginLeft: 16},
  mr16: {marginRight: 16},
  centerBox: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24},

  // Sub-header — 56 tall, padding 10/16, title centred.
  subHeader: {height: 56, paddingVertical: 10, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF'},
  backBtn: {position: 'absolute', left: 16, top: 14},
  subHeaderTitle: {color: DARK_BLUE, textAlign: 'center', fontFamily: 'Runda-Medium', fontSize: 16, lineHeight: 20, letterSpacing: 0.08}, // Heading/H3

  content: {paddingTop: 16, paddingHorizontal: 16},
  card: {backgroundColor: '#FFFFFF', borderRadius: 8, padding: 16, ...SHADOW},

  // Type scale
  h2: {color: NAVY, fontFamily: 'Runda-Bold', fontSize: 18, letterSpacing: 0.09}, // Heading/H2
  h4: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 14}, // Heading/H4
  h5: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12}, // Heading/H5
  caption: {color: DARK_GREY, fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16}, // Caption/Caption
  bodyM: {color: NAVY, fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18}, // Body/Body M
  measure: {position: 'absolute', opacity: 0, left: 0, right: 0, top: 0},
  readMore: {color: LIGHT_BLUE, fontFamily: 'Runda-Medium', fontSize: 14}, // Action/Action L

  // Avatar — 32 round on #EEF7FC.
  avatar: {width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, backgroundColor: AVATAR_BG, overflow: 'hidden'},
  avatarFallback: {alignItems: 'center', justifyContent: 'center'},
  avatarInitials: {color: DARK_BLUE, fontFamily: 'Runda-Medium', fontSize: 12},

  memberRow: {flexDirection: 'row', alignItems: 'center'},
  memberText: {flex: 1, marginLeft: 8},

  // Field rows
  field: {paddingVertical: 12},
  fieldDivider: {borderBottomWidth: 1, borderBottomColor: HAIRLINE},
  fieldLabelRow: {flexDirection: 'row', alignItems: 'center'},
  fieldLabel: {marginLeft: 8, color: DARK_GREY, fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16},
  fieldValue: {marginTop: 4, marginLeft: 24, color: NAVY, fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18},

  // Comments
  commentsSection: {marginTop: 16, marginHorizontal: -16, paddingHorizontal: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: HAIRLINE},
  commentsHeader: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  count: {color: DARK_GREY, fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18}, // Body/Body M
  sortLabel: {color: DARK_GREY, fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18}, // Body/Body M
  replyingRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  cancelReply: {color: LIGHT_BLUE, fontFamily: 'Runda-Medium', fontSize: 12},
  composer: {flexDirection: 'row', alignItems: 'center'},
  input: {
    // Figma: padding 10/16, radius 5, 1px Neutral Light Darkest.
    flex: 1, marginLeft: 8, minHeight: 36, maxHeight: 100,
    borderWidth: 1, borderColor: INPUT_BORDER, borderRadius: 5, backgroundColor: '#FFFFFF',
    paddingHorizontal: 16, paddingTop: Platform.OS === 'ios' ? 10 : 8, paddingBottom: Platform.OS === 'ios' ? 10 : 8,
    color: NAVY, fontFamily: 'Runda-Normal', fontSize: 12, lineHeight: 16,
  },
  postBtn: {marginLeft: 8, height: 36, paddingHorizontal: 16, borderRadius: 5, backgroundColor: DARK_BLUE, alignItems: 'center', justifyContent: 'center'},
  postBtnDisabled: {opacity: 0.5},
  postText: {color: '#FFFFFF', fontFamily: 'Runda-Medium', fontSize: 12},
  commentsLoader: {paddingVertical: 24},
  commentsEmpty: {paddingVertical: 20},
  // Figma (Project details · comments): full-width Navy pill, "Load More Comments".
  moreBtn: {
    marginTop: 20, alignSelf: 'stretch', height: 36, borderRadius: 50,
    backgroundColor: NAVY, alignItems: 'center', justifyContent: 'center',
  },
  moreBtnText: {color: '#FFFFFF', fontFamily: 'Runda-Medium', fontSize: 12, lineHeight: 16},

  thread: {marginTop: 20},
  comment: {flexDirection: 'row', alignItems: 'flex-start'},
  threadLine: {position: 'absolute', left: RAIL_X, top: COMMENT_AVATAR + 4, bottom: 0, width: THREAD_W, backgroundColor: THREAD},
  commentMain: {flex: 1, marginLeft: 8},
  commentTopRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  commentNameRow: {flex: 1, flexDirection: 'row', alignItems: 'center'},
  // Comment text — exact Figma (2026-12-08): name, "· Author" and Reply/likes
  // are Navy Action M (12, 500); job title + time is #8F9098 Heading/H5 (12, 500).
  commentName: {flexShrink: 1, color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12},
  commentMeta: {marginTop: 2, color: GREY, fontFamily: 'Runda-Medium', fontSize: 12},
  commentFlag: {marginLeft: 6, fontSize: 12},
  moreDots: {marginLeft: 8, paddingVertical: 4},
  commentText: {marginTop: 6, color: NAVY, fontFamily: 'Runda-Normal', fontSize: 14, lineHeight: 18}, // Body/Body M (Figma 2026-12-06)
  commentActions: {marginTop: 10, flexDirection: 'row', alignItems: 'center'},
  actionBtn: {flexDirection: 'row', alignItems: 'center'},
  actionText: {marginLeft: 6, color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12}, // Action/Action M
  actionTextActive: {color: DARK_BLUE, fontFamily: 'Runda-Medium'},

  // Reply: indented under the parent with an elbow from the thread line.
  // "View N replies": elbow ends at the link's middle (12px text, 16 line).
  viewRepliesElbow: {height: REPLY_GAP + 8},
  viewReplies: {color: NAVY, fontFamily: 'Runda-Medium', fontSize: 12, lineHeight: 16},
  replyWrap: {marginLeft: RAIL_X, paddingLeft: ELBOW_W + 4, paddingTop: REPLY_GAP},
  replyRail: {position: 'absolute', left: 0, top: 0, bottom: 0, width: THREAD_W, backgroundColor: THREAD},
  replyElbow: {
    position: 'absolute', left: 0, top: 0, width: ELBOW_W, height: REPLY_GAP + COMMENT_AVATAR / 2,
    borderLeftWidth: THREAD_W, borderBottomWidth: THREAD_W, borderColor: THREAD, borderBottomLeftRadius: 10,
  },

  // Footer
  footer: {position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 12, paddingHorizontal: 16, backgroundColor: '#FFFFFF', ...FOOTER_SHADOW},
  primaryBtn: {height: 40, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 50, backgroundColor: DARK_BLUE, alignItems: 'center', justifyContent: 'center'}, // Figma: 40 tall, 12/16 padding, radius 50
  primaryBtnText: {color: '#FFFFFF', fontFamily: 'Runda-Medium', fontSize: 12}, // Action/Action M (Figma 2026-12-06)
  // Owner bottom bar — exact Figma spec (2026-12-08): row, padding 16 16 8 16,
  // gap 12, 1px top border Neutral Light/Medium #E8E9F1, white (no shadow).
  ownerBar: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    flexDirection: 'row', alignItems: 'center',
    paddingTop: 16, paddingHorizontal: 16,
    borderTopWidth: 1, borderTopColor: HAIRLINE, backgroundColor: '#FFFFFF',
  },
  // "View in PMDirectory": 40 tall, padding 12, radius 50, 1px Dark Blue border, flex 1.
  ownerOutlineBtn: {flex: 1, height: 40, padding: 12, borderRadius: 50, borderWidth: 1, borderColor: DARK_BLUE, alignItems: 'center', justifyContent: 'center'},
  ownerOutlineBtnText: {color: DARK_BLUE, fontFamily: 'Runda-Medium', fontSize: 12}, // Action/Action M
  // "Edit project": 40 tall, padding 12/16, radius 50, Dark Blue fill, flex 1.
  ownerFilledBtn: {flex: 1, height: 40, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 50, backgroundColor: DARK_BLUE, alignItems: 'center', justifyContent: 'center'},
  ownerFilledBtnText: {color: '#FFFFFF', fontFamily: 'Runda-Medium', fontSize: 12}, // Action/Action M
  ml12: {marginLeft: 12}, // gap 12 (gap is unreliable on Android/Hermes here)
});

export default PMProjectDetailScreen;
