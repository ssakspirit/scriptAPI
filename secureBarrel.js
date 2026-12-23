import { world, system } from "@minecraft/server";

/**
 * SecureBarrel - Minecraft Bedrock Container Security System
 * 
 * 보안 통 시스템 사용 방법
 * 
 * 1. 황금 괭이를 준비합니다. 이 괭이가 "황금열쇠"입니다. (이름은 바꾸지 않아도 됩니다)
 * 
 * 2. 통(Barrel) 잠그기:
 *    - 황금열쇠를 들고 통을 클릭합니다
 *    - 채팅창에 설정할 비밀번호를 입력합니다
 *    - 이제 통이 잠깁니다
 * 
 * 3. 잠긴 통 열기:
 *    - 잠긴 통을 클릭합니다
 *    - 채팅창에 비밀번호를 입력합니다
 *    - 비밀번호가 맞으면 입력한 사람만 한 번 열 수 있습니다
 *    - 다시 열려면 비밀번호를 다시 입력해야 합니다
 * 
 * 4. 통 잠금 해제:
 *    - 황금열쇠를 들고 잠긴 통을 클릭하고 비밀번호를 입력합니다
 *    - 통의 잠금이 해제됩니다
 * 
 * 주의사항:
 * - 잠긴 통은 파괴할 수 없고, 폭발에도 부서지지 않습니다
 * - 호퍼로 아이템을 빼내는 것은 막지 못합니다
 * - 비밀번호는 채팅창에 표시되지 않습니다
 * - 월드를 나갔다 들어와도 잠금 상태가 유지됩니다
 * - 상자까지 잠그려면 secureChest.js를 사용하세요 (통도 지원하므로 둘을 함께 쓰지 마세요)
 */

// 데이터베이스 키 상수
const DB_KEY = "lockedContainers";

// 잠긴 컨테이너 관리를 위한 맵
const lockedContainers = new Map();

// 비밀번호를 맞춰 한 번 열 수 있는 플레이어 목록 { 컨테이너 키: Set<플레이어 이름> }
const openPermits = new Map();

// 비밀번호 입력 상태 관리
const passwordStates = new Map();

// 비밀번호 입력 상태 enum
const PasswordState = {
    SETTING: "SETTING",
    UNLOCKING: "UNLOCKING",
    REMOVING: "REMOVING"
};

// 보안 아이템(황금열쇠) 설정
const SECURITY_KEY_ID = "minecraft:golden_hoe";

// 차원과 좌표를 저장용 키로 변환
// 오버월드는 기존 저장 데이터와 호환되도록 좌표만 쓰고, 네더/엔드는 앞에 차원 ID를 붙여 구분한다
function toKey(dimension, location) {
    const position = `${location.x},${location.y},${location.z}`;
    return dimension.id === "minecraft:overworld" ? position : `${dimension.id}|${position}`;
}

// 손에 들고 있는 아이템 확인 함수
function getItem(player) {
    try {
        const inventory = player.getComponent("inventory");
        const selectedSlot = player.selectedSlotIndex;
        const item = inventory.container.getItem(selectedSlot).typeId;
        return item;
    } catch (err) {
        return undefined;
    }
}

// 통 열기 이벤트
world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
    const player = event.player;
    const block = event.block;
    
    if (block.typeId !== "minecraft:barrel") return;
    
    const currentPos = toKey(block.dimension, block.location);
    const item = getItem(player);

    // 황금열쇠로 상호작용하는 경우
    if (item === SECURITY_KEY_ID) {
        event.cancel = true;
        
        if (lockedContainers.has(currentPos)) {
            passwordStates.set(player.name, {
                containerPos: currentPos,
                state: PasswordState.REMOVING
            });
            player.sendMessage("§e잠금 해제를 위해 비밀번호를 입력하세요.");
        } else {
            passwordStates.set(player.name, {
                containerPos: currentPos,
                state: PasswordState.SETTING
            });
            player.sendMessage("§e채팅창에 설정할 비밀번호를 입력하세요.");
        }
        return;
    }
    
    // 잠긴 통인 경우
    if (lockedContainers.has(currentPos)) {
        // 이 플레이어가 비밀번호를 맞추고 아직 열지 않은 경우 (한 번 열면 권한 소멸)
        if (openPermits.get(currentPos)?.delete(player.name)) {
            return;
        }
        
        event.cancel = true;
        // 이 통의 비밀번호를 이미 묻고 있는 경우가 아니면 메시지 표시
        const pending = passwordStates.get(player.name);
        if (pending?.state !== PasswordState.UNLOCKING || pending.containerPos !== currentPos) {
            passwordStates.set(player.name, {
                containerPos: currentPos,
                state: PasswordState.UNLOCKING
            });
            player.sendMessage("§e채팅창에 비밀번호를 입력하세요.");
        }
    }
});

// 블록 파괴 이벤트
world.beforeEvents.playerBreakBlock.subscribe((event) => {
    const block = event.block;
    
    if (block.typeId === "minecraft:barrel") {
        const containerPos = toKey(block.dimension, block.location);
        
        if (lockedContainers.has(containerPos)) {
            event.cancel = true;
            event.player.sendMessage("§c잠긴 통은 파괴할 수 없습니다!");
        }
    }
});

// 채팅 이벤트 (비밀번호 입력 처리) 추가
world.beforeEvents.chatSend.subscribe((event) => {
    const player = event.sender;
    const message = event.message;
    
    if (!passwordStates.has(player.name)) return;
    
    event.cancel = true; // 비밀번호가 채팅에 표시되지 않도록 함
    
    const state = passwordStates.get(player.name);
    const containerPos = state.containerPos;
    
    if (state.state === PasswordState.SETTING) {
        if (lockedContainers.has(containerPos)) {
            // 비밀번호를 입력하는 사이에 다른 플레이어가 먼저 잠근 경우
            player.sendMessage("§c다른 플레이어가 이미 잠근 통입니다!");
        } else {
            // 새 비밀번호 설정
            lockedContainers.set(containerPos, { password: message });
            player.sendMessage("§a비밀번호가 설정되었습니다!");
            // beforeEvents(chatSend)는 읽기 전용 모드라 저장을 system.run으로 지연 실행
            system.run(() => saveData());
        }
    } else if (state.state === PasswordState.UNLOCKING) {
        // 비밀번호 확인
        const container = lockedContainers.get(containerPos);
        if (container && container.password === message) {
            player.sendMessage("§a비밀번호가 확인되었습니다. 통을 열 수 있습니다!");
            const permits = openPermits.get(containerPos) ?? new Set();
            permits.add(player.name);
            openPermits.set(containerPos, permits);
        } else {
            player.sendMessage("§c잘못된 비밀번호입니다!");
        }
    } else if (state.state === PasswordState.REMOVING) {
        // 잠금 해제를 위한 비밀번호 확인
        const container = lockedContainers.get(containerPos);
        if (container && container.password === message) {
            lockedContainers.delete(containerPos);
            openPermits.delete(containerPos);
            player.sendMessage("§a통의 잠금이 해제되었습니다!");
            system.run(() => saveData());
        } else {
            player.sendMessage("§c잘못된 비밀번호입니다!");
        }
    }
    
    passwordStates.delete(player.name);
});

// 폭발 이벤트 (TNT, 크리퍼 등이 잠긴 통을 부수지 못하게 제외)
world.beforeEvents.explosion.subscribe((event) => {
    const blocks = event.getImpactedBlocks();
    const breakable = blocks.filter((block) =>
        !(block.typeId === "minecraft:barrel" && lockedContainers.has(toKey(block.dimension, block.location))));
    if (breakable.length !== blocks.length) event.setImpactedBlocks(breakable);
});

// 플레이어 퇴장 시 입력 상태와 열기 권한 정리
world.afterEvents.playerLeave.subscribe((event) => {
    passwordStates.delete(event.playerName);
    for (const permits of openPermits.values()) permits.delete(event.playerName);
});

// 데이터 저장 함수
function saveData() {
    try {
        const data = Object.fromEntries(lockedContainers);
        world.setDynamicProperty(DB_KEY, JSON.stringify(data));
    } catch (error) {
        console.warn("데이터 저장 실패:", error);
    }
}

// 데이터 로드 함수
function loadData() {
    try {
        const savedData = world.getDynamicProperty(DB_KEY);
        if (savedData) {
            const data = JSON.parse(savedData);
            for (const [key, value] of Object.entries(data)) {
                lockedContainers.set(key, value);
            }
        }
    } catch (error) {
        console.warn("데이터 로드 실패:", error);
    }
}

// 월드 로드 시 데이터 불러오기
// 스크립트 최초 로드 시점(early-execution)에는 월드 데이터에 접근할 수 없어 worldLoad 이후에 실행
world.afterEvents.worldLoad.subscribe(() => {
    loadData();
});
