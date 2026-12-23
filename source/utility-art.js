// The same four illustrations are used on the tiles and in the tool headings.
const utilityArt = {
  variants: `
    <path fill="#ede7ff" stroke="none" d="M22 106C3 52 60 17 111 19c49 2 78 54 52 99-25 43-123 36-141-12Z"/>
    <g transform="rotate(-13 69 83)">
      <rect x="34" y="33" width="79" height="99" rx="8" fill="#c2afff"/>
      <rect x="30" y="29" width="79" height="99" rx="8" fill="white"/>
      <path d="M42 43h38M42 51h20M43 110h46" stroke="#9584db"/>
      <path d="M50 71v-7h25L59 96" stroke-width="6"/>
      <path d="M50 82h20" stroke-width="4"/>
    </g>
    <g transform="rotate(10 119 92)">
      <rect x="84" y="41" width="78" height="98" rx="8" fill="#9881ea"/>
      <rect x="80" y="37" width="78" height="98" rx="8" fill="#c9b8ff"/>
      <path d="M92 51h27M92 121h54" stroke="#7862c2"/>
      <circle cx="119" cy="85" r="26" fill="#fff" stroke-width="2.8"/>
      <path d="M109 76v-5h21l-14 28" stroke-width="5.8"/>
      <path d="M109 87h18" stroke-width="4"/>
    </g>
    <path d="m140 11 4 11 11 4-11 4-4 11-4-11-11-4 11-4Z" fill="#ffda59" stroke-width="2.7"/>
    <path d="m14 70 8 3m-6 10 5-1m148-39 6-7m0 16 7-2" stroke="#795acc"/>`,
  reports: `
    <path fill="#dcf6ef" stroke="none" d="M19 97C8 57 47 15 104 17s76 36 69 80c-9 61-135 68-154 0Z"/>
    <g transform="rotate(-8 80 74)">
      <path d="M28 52Q28 29 51 29h58q22 0 22 23v30q0 20-21 20H66l-25 16 4-17q-17-2-17-21Z" fill="#81dfc0"/>
      <path d="M53 63 69 79 98 50" stroke-width="12"/>
      <path d="M53 63 69 79 98 50" stroke="white" stroke-width="6"/>
    </g>
    <g transform="rotate(7 130 106)">
      <path d="M85 92q0-18 17-18h47q18 0 18 18v15q0 16-16 17l3 15-22-15h-30q-17 0-17-17Z" fill="white"/>
      <path d="M105 99h.1m20 0h.1m20 0h.1" stroke-width="8"/>
    </g>
    <path d="m154 26 4 11 11 4-11 4-4 11-4-11-11-4 11-4Z" fill="#ffda59" stroke-width="2.7"/>
    <path d="m17 48-8-4m14-6-5-8m40 98-3 9m15-10 2 6" stroke="#199376"/>`,
  windows: `
    <path fill="#ffefdb" stroke="none" d="M17 101c-8-36 17-80 70-84 70-5 98 36 86 83-15 60-143 65-156 1Z"/>
    <g transform="rotate(-8 84 78)">
      <rect x="31" y="35" rx="12" width="112" height="91" fill="#ffce94"/>
      <rect x="27" y="30" rx="12" width="112" height="91" fill="white"/>
      <path d="M27 58V42q0-12 12-12h88q12 0 12 12v16Z" fill="#ff9286"/>
      <path d="M49 21v19m66-19v19" stroke-width="6"/>
      <path d="M45 75h7m14 0h7m14 0h7m14 0h7M45 90h7m14 0h7m14 0h7m-49 15h7m14 0h7m14 0h7" stroke-width="6"/>
      <rect x="60" y="81" width="20" height="18" rx="4" fill="#ffdb65" stroke-width="2.5"/>
    </g>
    <circle cx="133" cy="105" r="36" fill="#ffda59"/>
    <circle cx="133" cy="105" r="28" fill="white" stroke-width="2.6"/>
    <path d="M133 86v19l14 7" stroke-width="4.5"/>
    <circle cx="133" cy="105" r="2.5" fill="#24253b"/>
    <path d="m150 50 6-9m4 18 12-5m-8 15 7 1M14 110l-6 4m15 6-4 8" stroke="#df6743"/>`,
  scrolls: `
    <path fill="#e1edff" stroke="none" d="M15 81c0-49 64-78 122-55 48 19 47 90 12 108-52 28-134 6-134-53Z"/>
    <g transform="rotate(-8 86 78)">
      <path d="M48 25h90q13 0 13 22h-23l-2 74q0 12-13 12H39Z" fill="#f3c970"/>
      <path d="M48 25h91q-12 0-13 20v69H54l-14 19V41q0-16 8-16Z" fill="#fff4cf"/>
      <path d="M22 112h84q0 19 10 21H36q-14 0-14-21Z" fill="#ffdb87"/>
      <path d="M56 47h49M56 62h29M56 77h24M56 92h15" stroke="#a57a34" stroke-width="4"/>
    </g>
    <g transform="rotate(-7 120 90)">
      <rect x="135" y="107" width="17" height="46" rx="7" transform="rotate(-39 144 107)" fill="#729fff"/>
      <circle cx="119" cy="87" r="34" fill="#91b7ff"/>
      <circle cx="119" cy="87" r="26" fill="#e6f4ff" stroke-width="2.6"/>
      <path d="M101 85q1-12 13-15" stroke="white" stroke-width="6"/>
      <path d="M112 80q1-9 10-7c9 3 6 11 0 14q-4 2-4 6m0 8h.1" stroke-width="5"/>
    </g>
    <path d="m20 45 4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" fill="#ffda59" stroke-width="2.7"/>
    <path d="m150 55 6-7m3 17 10-3m-7 14 6 2" stroke="#4176de"/>`,
};
