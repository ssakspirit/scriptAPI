/*
사용법:
1. 플레이어 텔레포트: !tp <플레이어이름>
   예시: !tp Steve

2. 위치 저장: !tp 저장 <위치이름>
   예시: !tp 저장 집

3. 저장된 위치로 이동: !tp <위치이름>
   예시: !tp 집

4. 저장된 위치 목록 확인: !tp 목록

주의: 
- 위치는 플레이어별로 저장됩니다
- 저장된 위치는 서버 재시작 후에도 유지됩니다
*/

import { world, system } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";

// 위치 저장을 위한 객체
let savedLocations = {};

// 저장된 위치 로드
function loadSavedLocations() {
    const savedData = world.getDynamicProperty("savedLocations");
    if (savedData) {
        savedLocations = JSON.parse(savedData);
    }
}

// 위치 저장 함수
function saveSavedLocations() {
    world.setDynamicProperty("savedLocations", JSON.stringify(savedLocations));
}

// 초기 로드
// 스크립트 최초 로드 시점(early-execution)에는 월드 데이터에 접근할 수 없어 worldLoad 이후에 실행
world.afterEvents.worldLoad.subscribe(() => {
    loadSavedLocations();
});

// 채팅 이벤트 리스너 등록
world.beforeEvents.chatSend.subscribe((event) => {
    const message = event.message;
    const player = event.sender;

    // !tp 명령어 확인
    if (message.startsWith('!tp')) {
        event.cancel = true;
        
        const args = message.split(' ');
        
        if (args.length < 2) {
            world.sendMessage('§c사용법: !tp <플레이어> 또는 !tp 저장 <위치이름>');
            return;
        }

        // !tp 저장 명령어 처리
        if (args[1] === '저장' && args.length > 2) {
            const locationName = args[2];
            savedLocations[player.name] = savedLocations[player.name] || {};
            savedLocations[player.name][locationName] = {
                x: Math.floor(player.location.x),
                y: Math.floor(player.location.y),
                z: Math.floor(player.location.z),
                dimension: player.dimension.id
            };
            
            // beforeEvents(chatSend)는 읽기 전용 모드라 저장을 system.run으로 지연 실행
            system.run(() => saveSavedLocations());
            world.sendMessage(`§a${player.name}님이 현재 위치를 '${locationName}'으로 저장했습니다.`);
            return;
        }

        // !tp 목록 명령어 처리
        if (args[1] === '목록') {
            const playerLocations = savedLocations[player.name];
            if (!playerLocations || Object.keys(playerLocations).length === 0) {
                world.sendMessage("§c저장된 위치가 없습니다.");
                return;
            }

            world.sendMessage(`§a${player.name}님의 저장된 위치 목록:`);
            Object.entries(playerLocations).forEach(([name, loc]) => {
                world.sendMessage(`§7- ${name}: X:${loc.x} Y:${loc.y} Z:${loc.z}`);
            });
            return;
        }

        // 저장된 위치로 텔레포트
        const playerLocations = savedLocations[player.name];
        if (playerLocations && playerLocations[args[1]]) {
            const loc = playerLocations[args[1]];
            system.run(() => {
                // 블록 가운데로 이동. 차원 정보가 없는 예전 저장 위치는 현재 차원에서 이동
                player.teleport(
                    { x: loc.x + 0.5, y: loc.y, z: loc.z + 0.5 },
                    { dimension: loc.dimension ? world.getDimension(loc.dimension) : player.dimension }
                );
                world.sendMessage(`§a${player.name}님이 저장된 위치 '${args[1]}'(으)로 이동했습니다.`);
            });
            return;
        }

        // 다른 플레이어에게 텔레포트
        // 플레이어 이름에 띄어쓰기가 있을 수 있으므로 명령어 뒤 전체를 이름으로 사용
        const targetName = args.slice(1).join(' ').trim();
        const targetPlayer = world.getAllPlayers().find(p => p.name === targetName);
        if (!targetPlayer) {
            world.sendMessage('§c해당 플레이어나 저장된 위치를 찾을 수 없습니다.');
            return;
        }

        system.run(() => {
            player.teleport(targetPlayer.location, { dimension: targetPlayer.dimension });
            world.sendMessage(`§a${player.name}님이 ${targetPlayer.name}에게 텔레포트했습니다.`);
        });
    }
});
