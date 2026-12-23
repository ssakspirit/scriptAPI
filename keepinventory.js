/*
사용법:
!인벤 - 인벤세이브 기능을 켜거나 끕니다.
!인벤 상태 - 현재 인벤세이브 기능의 상태를 확인합니다.

주의: 
- 인벤세이브가 켜져있으면 사망 시 아이템을 잃지 않습니다.
- 상태는 월드의 게임 규칙(keepInventory)에 저장되므로 서버를 재시작해도 유지됩니다.
*/

import { world, system } from "@minecraft/server";

// 인벤세이브 기능을 켜고 끄는 함수
function toggleInventorySave() {
    // 별도 변수 대신 실제 게임 규칙 값을 기준으로 해야 재시작 후나 /gamerule로 바꾼 뒤에도 상태가 맞음
    const enabled = !world.gameRules.keepInventory;
    // beforeEvents(chatSend)는 읽기 전용 모드라 게임 규칙 변경을 system.run으로 지연 실행
    system.run(() => {
        world.gameRules.keepInventory = enabled;
    });
    return enabled;
}

// 채팅 이벤트 리스너 등록
world.beforeEvents.chatSend.subscribe((event) => {
    const message = event.message;
    const player = event.sender;

    // !인벤 명령어 확인
    if (message.startsWith('!인벤')) {
        event.cancel = true;
        
        const args = message.split(' ');
        
        // 상태 확인 명령어
        if (args[1] === '상태') {
            const status = world.gameRules.keepInventory ? '§a활성화' : '§c비활성화';
            world.sendMessage(`§7현재 인벤세이브 상태: ${status}`);
            return;
        }
        
        // 토글 명령어
        const newState = toggleInventorySave();
        const stateMessage = newState ? '§a활성화' : '§c비활성화';
        world.sendMessage(`§7인벤세이브 기능이 ${stateMessage} §7되었습니다.`);
    }
});
