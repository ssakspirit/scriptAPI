/*
사용법:
!아이템 - 현재 손에 들고 있는 아이템의 이름을 채팅창에 표시합니다.
!로어 <설명텍스트> - 현재 손에 들고 있는 아이템의 설명을 변경합니다.
!로어추가 <설명텍스트> - 기존 로어에 줄바꿈을 하고 내용을 추가합니다.
예시: !로어 이 검은 스티브코딩이 처음으로 만든 검으로 전설적인 이야기가 담겨있습니다.

주의: 
- 설명을 변경하고 싶은 아이템을 손에 들고 명령어를 사용하세요.
- 설명을 제거하려면 !로어 명령어만 입력하세요.
*/
import { world, system } from "@minecraft/server";

function getItem(player) {
    try {
        const inventory = player.getComponent("inventory");
        const selectedSlot = player.selectedSlotIndex;
        return inventory.container.getItem(selectedSlot);
    } catch (err) {
        return undefined;
    }
}

world.beforeEvents.chatSend.subscribe((event) => {
    const message = event.message;
    const player = event.sender;

    if (message === '!아이템') {
        event.cancel = true;
        
        const itemType = getItem(player)?.typeId;
        
        if (!itemType) {
            world.sendMessage("§c손에 아이템을 들고 있지 않습니다.");
            return;
        }

        const itemName = itemType.replace('minecraft:', '');
        world.sendMessage(`§a${player.name}님이 들고 있는 아이템: §e${itemName}`);
    }
    
    // '!로어추가'도 '!로어'로 시작하므로 먼저 구분해서 하나만 실행
    if (message.startsWith('!로어추가')) {
        event.cancel = true;

        const additionalLore = message.slice('!로어추가'.length).trim();
        if (!additionalLore) {
            world.sendMessage("§c사용법: !로어추가 <추가할 설명>");
            return;
        }

        updateHeldItemLore(
            player,
            (oldLore) => [...oldLore, additionalLore],
            `§a아이템의 설명에 새로운 줄이 추가되었습니다: '${additionalLore}'`
        );
    } else if (message.startsWith('!로어')) {
        event.cancel = true;

        const loreText = message.slice('!로어'.length).trim();
        updateHeldItemLore(
            player,
            () => loreText ? [loreText] : [],
            loreText ? `§a아이템의 설명이 '${loreText}'로 변경되었습니다.` : "§a아이템의 로어가 제거되었습니다."
        );
    }
});

// 손에 든 아이템의 로어 변경
// 새 아이템을 만들지 않고 원래 아이템을 수정해야 인챈트와 내구도가 유지됨
function updateHeldItemLore(player, makeLore, successMessage) {
    // beforeEvents(chatSend)는 읽기 전용 모드라 인벤토리 변경을 system.run으로 지연 실행
    system.run(() => {
        try {
            const item = getItem(player);
            if (!item) {
                world.sendMessage("§c손에 아이템을 들고 사용해주세요.");
                return;
            }

            item.setLore(makeLore(item.getLore()));
            player.getComponent("inventory").container.setItem(player.selectedSlotIndex, item);
            world.sendMessage(successMessage);
        } catch (error) {
            world.sendMessage("§c아이템 설명 변경에 실패했습니다: " + error.message);
        }
    });
}
