import { world, system, PlayerPermissionLevel } from '@minecraft/server';

/**
 * 운영자 권한 확인 헬퍼 함수
 * 실제 OP(playerPermissionLevel이 Operator)이거나 op/admin 태그가 있으면 운영자로 인정합니다.
 */
function isOperator(player) {
    return player.playerPermissionLevel === PlayerPermissionLevel.Operator
        || player.hasTag("op") || player.hasTag("admin");
}

/*
사용 방법:
1. 이 스크립트를 Minecraft Bedrock Edition의 행동 팩에 포함시킵니다.
2. 행동 팩을 월드에 적용합니다.
3. 게임 내에서 다음 채팅 명령어를 사용하여 금지 영역을 설정합니다:
   - '금지시작': 현재 플레이어 위치를 금지 영역의 시작점으로 설정합니다.
   - '금지끝': 현재 플레이어 위치를 금지 영역의 끝점으로 설정합니다.
   - '초기화': 설정된 금지 영역을 초기화합니다.
4. 금지 영역이 설정되면, 일반 플레이어는 해당 영역 내에서 블록을 파괴하거나 설치할 수 없습니다.
5. 관리자(OP) 권한이 있는 플레이어는 금지 영역 내에서도 블록을 조작할 수 있습니다.
6. 설정된 금지 영역은 월드가 저장될 때 함께 저장되며, 월드를 다시 로드해도 유지됩니다.

주의사항:
- 금지 영역을 설정하려면 최소 두 개의 명령어(금지시작, 금지끝)를 사용해야 합니다.
- 금지 영역은 육면체 모양으로 설정되며, 금지시작과 금지끝 좌표를 대각선으로 하는 영역이 생성됩니다.
- 금지 영역 명령어는 관리자만 사용할 수 있으며, 영역은 설정한 차원에만 적용됩니다.
- 초기화 명령어를 사용하면 설정된 금지 영역이 완전히 삭제되므로 주의해서 사용하세요.
*/

// 금지된 영역의 좌표를 저장할 변수
let restrictedRegion = {
    min: null,
    max: null,
    dimension: null
};

// 저장된 데이터 로드
function loadRestrictedRegion() {
    const minString = world.getDynamicProperty('restrictedMin');
    const maxString = world.getDynamicProperty('restrictedMax');
    if (minString && maxString) {
        restrictedRegion.min = JSON.parse(minString);
        restrictedRegion.max = JSON.parse(maxString);
        // 차원 정보가 없는 예전 영역은 기존처럼 모든 차원에 적용
        restrictedRegion.dimension = world.getDynamicProperty('restrictedDimension') ?? null;
    }
}

// 데이터 저장
function saveRestrictedRegion() {
    world.setDynamicProperty('restrictedMin', JSON.stringify(restrictedRegion.min));
    world.setDynamicProperty('restrictedMax', JSON.stringify(restrictedRegion.max));
    world.setDynamicProperty('restrictedDimension', restrictedRegion.dimension ?? undefined);
}

// 채팅 명령어를 처리하는 함수
function handleChatCommand(player, message) {
    if (!['금지시작', '금지끝', '초기화'].includes(message)) return;

    // 누구나 영역을 바꾸거나 지울 수 있으면 보호가 의미 없으므로 관리자만 허용
    if (!isOperator(player)) {
        player.sendMessage('§c금지 영역 명령어는 관리자만 사용할 수 있습니다.');
        return;
    }

    switch (message) {
        case '금지시작':
            restrictedRegion.min = { x: player.location.x, y: player.location.y, z: player.location.z };
            restrictedRegion.dimension = player.dimension.id;
            player.sendMessage('§a금지 영역의 시작 지점이 설정되었습니다.');
            // beforeEvents(chatSend)는 읽기 전용 모드라 저장을 system.run으로 지연 실행
            system.run(() => saveRestrictedRegion());
            break;
        case '금지끝':
            restrictedRegion.max = { x: player.location.x, y: player.location.y, z: player.location.z };
            restrictedRegion.dimension = player.dimension.id;
            player.sendMessage('§a금지 영역의 끝 지점이 설정되었습니다.');
            system.run(() => saveRestrictedRegion());
            break;
        case '초기화':
            restrictedRegion = { min: null, max: null, dimension: null };
            player.sendMessage('§a금지 영역이 초기화되었습니다.');
            system.run(() => saveRestrictedRegion());
            break;
    }
}

// 채팅 이벤트 구독
world.beforeEvents.chatSend.subscribe((ev) => {
    handleChatCommand(ev.sender, ev.message);
});

// 블록이 금지된 영역 안에 있는지 확인하는 함수
function isInRestrictedRegion(block) {
    const { min, max, dimension } = restrictedRegion;
    if (!min || !max) return false;
    if (dimension && dimension !== block.dimension.id) return false;

    // 시작/끝을 어느 방향으로 찍어도 동작하도록 축마다 작은 값과 큰 값을 구하고,
    // 플레이어 좌표의 소수점을 버려 서 있던 칸까지 포함
    return ['x', 'y', 'z'].every(axis =>
        block.location[axis] >= Math.floor(Math.min(min[axis], max[axis])) &&
        block.location[axis] <= Math.floor(Math.max(min[axis], max[axis]))
    );
}

// 플레이어가 블록을 파괴할 때 발생하는 이벤트
world.beforeEvents.playerBreakBlock.subscribe((ev) => {
    const player = ev.player;

    if (isInRestrictedRegion(ev.block)) {
        if (!isOperator(player)) { // 관리자는 허용 (PermissionLevel)
            ev.cancel = true;
            player.sendMessage(`§c이 영역에서는 블록을 파괴할 수 없습니다.`);
        }
    }
});

// 플레이어가 블록을 설치할 때 발생하는 이벤트
world.beforeEvents.playerPlaceBlock.subscribe((ev) => {
    const player = ev.player;

    if (isInRestrictedRegion(ev.block)) {
        if (!isOperator(player)) { // 관리자는 허용 (PermissionLevel)
            ev.cancel = true;
            player.sendMessage(`§c이 영역에서는 블록을 설치할 수 없습니다.`);
        }
    }
});

// 저장된 데이터 로드
// 스크립트 최초 로드 시점(early-execution)에는 월드 데이터에 접근할 수 없어 worldLoad 이후에 실행
world.afterEvents.worldLoad.subscribe(() => {
    loadRestrictedRegion();
});
