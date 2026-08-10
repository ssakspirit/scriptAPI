/**
 * Chat Command System - 커스텀 명령어 시스템 (Stable 전용)
 *
 * [ 기능 설명 ]
 * - 슬래시 명령어를 입력하면 미리 설정된 동작이 실행됩니다.
 * - world.afterEvents.chatSend는 베타 전용 API라 stable 채널에서 쓸 수 없어,
 *   대신 stable로 확인된 system.beforeEvents.startup + CustomCommandRegistry로 구현합니다.
 *
 * [ 사용 가능한 명령어 ]
 * - /chatcmd:one   : 확인 메시지를 표시합니다.
 * - /chatcmd:two   : 확인 메시지를 표시하고 사과 아이템 1개를 지급합니다.
 * - /chatcmd:three : 확인 메시지를 표시하고 신속 효과를 10초간 부여합니다.
 *
 * [ 명령어 추가 방법 ]
 * register() 호출을 추가하여 명령어를 확장할 수 있습니다.
 * 예시:
 * register("chatcmd:new", "새로운 명령어", (player) => {
 *     player.sendMessage("새로운 명령어 실행");
 * });
 *
 * [ 주의사항 ]
 * - 명령어 이름에는 네임스페이스(chatcmd:)가 필요합니다.
 * - 명령어를 입력한 플레이어에게만 효과가 적용됩니다.
 * - 커스텀 명령어 콜백은 restricted-execution 모드로 실행되므로,
 *   인벤토리/효과 등 상태를 바꾸는 API는 system.run으로 감싸야 합니다.
 */

import { system, ItemStack, CustomCommandStatus } from "@minecraft/server";

system.beforeEvents.startup.subscribe((e) => {
    const registry = e.customCommandRegistry;

    const register = (name, description, action) => {
        registry.registerCommand({ name, description, permissionLevel: 0 }, (origin) => {
            const player = origin.sourceEntity;
            if (!player) return { status: CustomCommandStatus.Failure };
            action(player);
            return { status: CustomCommandStatus.Success };
        });
    };

    register("chatcmd:one", "명령어1을 실행합니다", (player) => {
        player.sendMessage("명령어1을 실행함");
    });

    register("chatcmd:two", "명령어2를 실행합니다 (사과 지급)", (player) => {
        player.sendMessage("명령어2를 실행함");
        // 커스텀 명령어 콜백도 restricted-execution이라 mutating API는 system.run으로 지연
        system.run(() => {
            player.getComponent("inventory").container.addItem(new ItemStack("minecraft:apple", 1));
        });
    });

    register("chatcmd:three", "명령어3을 실행합니다 (신속 효과)", (player) => {
        player.sendMessage("명령어3을 실행함");
        system.run(() => {
            player.addEffect("minecraft:speed", 200, { amplifier: 1 });
        });
    });
});
