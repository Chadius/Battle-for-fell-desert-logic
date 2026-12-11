/// <reference types="node" />
import { test, expect } from "vitest"
import { readFileSync } from "fs"
import { join, dirname } from "path"
import { fileURLToPath } from "url"
import { MissionEngine } from "../../../../mission/missionEngine/missionEngine.js"
import type { MissionLoadResult } from "../../../../mission/missionJsonLoad.js"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const campaignFolderPath = join(__dirname, "..")

const readJson = (folderPath: string, fileName: string): unknown =>
    JSON.parse(readFileSync(join(folderPath, fileName), "utf-8"))

function loadMissionBundle(folderPath: string): MissionLoadResult {
    return new MissionEngine().loadMissionFromJson({
        campaignData: {
            squaddies: readJson(campaignFolderPath, "squaddies.json"),
            attributeSheets: readJson(
                campaignFolderPath,
                "attributeSheets.json"
            ),
            actions: readJson(campaignFolderPath, "actions.json"),
        },
        squaddies: readJson(folderPath, "squaddies.json"),
        attributeSheets: readJson(folderPath, "attributeSheets.json"),
        maps: readJson(folderPath, "maps.json"),
        actions: readJson(folderPath, "actions.json"),
        missionState: readJson(folderPath, "missionState.json"),
    })
}

const missionFolders = [
    "testHarness",
    "movement",
    "targetPractice",
    "sneakAttack",
]

for (const folder of missionFolders) {
    test(`${folder} JSON bundle loads and validates via MissionEngine`, () => {
        const result = loadMissionBundle(join(__dirname, folder))
        expect(result).toMatchObject({ isValid: true })
    })
}
