/**
 * Allow Block System - 블록 설치/파괴 허용 영역 시스템
 *
 * [ 기능 설명 ]
 * - 특정 영역 내에서만 블록 파괴 및 설치를 허용합니다.
 * - 관리자(OP)는 모든 영역에서 블록을 자유롭게 설치/파괴할 수 있습니다.
 * - 일반 플레이어는 지정된 영역 내에서만 블록을 설치/파괴할 수 있습니다.
 *
 * [ 사용 방법 ]
 * 1. allowRegion 변수에서 허용 영역의 좌표를 설정합니다.
 *    - min: 영역의 최소 좌표 (x, y, z)
 *    - max: 영역의 최대 좌표 (x, y, z)
 *
 * 2. 일반 플레이어가 허용 영역 밖에서 블록을 설치/파괴하려고 하면
 *    작업이 취소되고 경고 메시지가 표시됩니다.
 *
 * [ 주의사항 ]
 * - 영역 설정 시 좌표값을 정확히 입력해야 합니다.
 * - op 또는 admin 태그를 가진 플레이어는 모든 제한에서 제외됩니다.
 * - 태그 부여: /tag 플레이어이름 add op
 */

import { world, PlayerPermissionLevel } from '@minecraft/server';

/**
 * 운영자 권한 확인 헬퍼 함수
 * 실제 OP(playerPermissionLevel이 Operator)이거나 op/admin 태그가 있으면 운영자로 인정합니다.
 */
function isOperator(player) {
    return player.playerPermissionLevel === PlayerPermissionLevel.Operator
        || player.hasTag("op") || player.hasTag("admin");
}

// 허용된 블록 파괴/설치 영역의 최소, 최대 좌표 설정
const allowRegion = {
    min: { x: -10, y: -60, z: -10 },  // 최소 좌표
    max: { x: 10, y: -50, z: 10 }     // 최대 좌표
};

// 플레이어가 블록을 파괴할 때 발생하는 이벤트
world.beforeEvents.playerBreakBlock.subscribe((ev) => {
    const player = ev.player;
    const { x, y, z } = ev.block.location;

    // 현재 블록의 위치가 허용된 영역 안에 있는지 확인
    const isAllowed = (
        x >= allowRegion.min.x && x <= allowRegion.max.x &&
        y >= allowRegion.min.y && y <= allowRegion.max.y &&
        z >= allowRegion.min.z && z <= allowRegion.max.z
    );

    // 허용된 영역이 아닐 경우 파괴 금지
    if (!isAllowed) {
        if (!isOperator(player)) { // PermissionLevel 사용
            ev.cancel = true;
            player.sendMessage(`§c이 영역에서는 블록을 파괴할 수 없습니다.`);
        }
    }
});

// 플레이어가 블록을 설치할 때 발생하는 이벤트
world.beforeEvents.playerPlaceBlock.subscribe((ev) => {
    const player = ev.player;
    const { x, y, z } = ev.block.location;

    // 현재 블록의 위치가 허용된 영역 안에 있는지 확인
    const isAllowed = (
        x >= allowRegion.min.x && x <= allowRegion.max.x &&
        y >= allowRegion.min.y && y <= allowRegion.max.y &&
        z >= allowRegion.min.z && z <= allowRegion.max.z
    );

    // 허용된 영역이 아닐 경우 설치 금지
    if (!isAllowed) {
        if (!isOperator(player)) { // PermissionLevel 사용
            ev.cancel = true;
            player.sendMessage(`§c이 영역에서는 블록을 설치할 수 없습니다.`);
        }
    }
});
