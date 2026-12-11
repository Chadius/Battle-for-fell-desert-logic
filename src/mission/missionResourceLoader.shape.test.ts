import { describe, expect, it } from "vitest"
import { MissionResourceLoader } from "./missionResourceLoader.js"
import {
    MissionEngineTestHarness,
    MissionEngineTestHarnessIds,
} from "../testUtils/mission/missionEngineTestHarness.js"
import { SquaddieItemService } from "../squaddieItem/squaddieItem.js"
import {
    DataLoadErrorReason,
    DataObjectType,
    ReceivedJsonType,
    type TDataObjectType,
    type TReceivedJsonType,
} from "../dataLoad/dataLoadError.js"

type LoaderAddMethodName =
    | "addSquaddiesFromJson"
    | "addAttributeSheetsFromJson"
    | "addItemsFromJson"
    | "addMapsFromJson"
    | "addActionsFromJson"

interface LoaderSection {
    methodName: LoaderAddMethodName
    dataObjectType: TDataObjectType
    serializedEntry: { id: string }
}

const findSerializedEntry = <T extends { id: string }>(
    entries: T[],
    id: string
): T => {
    const entry = entries.find((candidate) => candidate.id === id)
    if (entry == undefined)
        throw new Error(`[findSerializedEntry]: no entry ${id}`)
    return entry
}

const loaderSections: LoaderSection[] = [
    {
        methodName: "addSquaddiesFromJson",
        dataObjectType: DataObjectType.OUT_OF_BATTLE_SQUADDIE,
        serializedEntry: findSerializedEntry(
            MissionEngineTestHarness.serializeSquaddies(),
            MissionEngineTestHarnessIds.lini.outOfBattleSquaddieId
        ),
    },
    {
        methodName: "addAttributeSheetsFromJson",
        dataObjectType: DataObjectType.OUT_OF_BATTLE_SQUADDIE_ATTRIBUTE_SHEET,
        serializedEntry: findSerializedEntry(
            MissionEngineTestHarness.serializeAttributeSheets(),
            MissionEngineTestHarnessIds.lini.attributeSheetId
        ),
    },
    {
        methodName: "addItemsFromJson",
        dataObjectType: DataObjectType.SQUADDIE_ITEM,
        serializedEntry: SquaddieItemService.serialize(
            SquaddieItemService.new({ id: "healing-potion" })
        ),
    },
    {
        methodName: "addMapsFromJson",
        dataObjectType: DataObjectType.COORDINATE_MAP,
        serializedEntry: findSerializedEntry(
            MissionEngineTestHarness.serializeMaps(),
            MissionEngineTestHarnessIds.mapId
        ),
    },
    {
        methodName: "addActionsFromJson",
        dataObjectType: DataObjectType.SQUADDIE_ACTION,
        serializedEntry: MissionEngineTestHarness.serializedAction(
            MissionEngineTestHarnessIds.lini.scimitarActionId
        ),
    },
]

const misshapenData: {
    description: string
    data: unknown
    receivedJsonType: TReceivedJsonType
}[] = [
    {
        description: "null",
        data: null,
        receivedJsonType: ReceivedJsonType.NULL,
    },
    {
        description: "a string",
        data: "squaddies.json",
        receivedJsonType: ReceivedJsonType.STRING,
    },
    {
        description: "a number",
        data: 7,
        receivedJsonType: ReceivedJsonType.NUMBER,
    },
    {
        description: "a boolean",
        data: true,
        receivedJsonType: ReceivedJsonType.BOOLEAN,
    },
    {
        description: "nothing",
        data: undefined,
        receivedJsonType: ReceivedJsonType.UNDEFINED,
    },
    {
        description: "a function, which JSON cannot hold",
        data: () => [],
        receivedJsonType: ReceivedJsonType.NOT_A_JSON_VALUE,
    },
    {
        description: "{ createdAt, data } wrapping null",
        data: { createdAt: "2026-12-10", data: null },
        receivedJsonType: ReceivedJsonType.NULL,
    },
]

const supportedShapes: {
    description: string
    wrap: (serializedEntry: { id: string }) => unknown
}[] = [
    { description: "a single entry", wrap: (entry) => entry },
    { description: "a list of entries", wrap: (entry) => [entry] },
    {
        description: "{ createdAt, data } wrapping a single entry",
        wrap: (entry) => ({ createdAt: "2026-12-10", data: entry }),
    },
    {
        description: "{ createdAt, data } wrapping a list",
        wrap: (entry) => ({ createdAt: "2026-12-10", data: [entry] }),
    },
]

describe("MissionResourceLoader, when the data is not an entry, a list of entries, or { createdAt, data } wrapping either", () => {
    describe.each(misshapenData)(
        "given $description",
        ({ data, receivedJsonType }) => {
            it.each(loaderSections)(
                "$methodName reports one error naming the section's object type and what it received",
                ({ methodName, dataObjectType }) => {
                    const loader = new MissionResourceLoader()

                    const errors = loader[methodName](data)

                    expect(errors).toEqual([
                        {
                            reason: DataLoadErrorReason.SECTION_IS_NOT_AN_ENTRY_OR_LIST,
                            dataObjectType,
                            receivedJsonType,
                        },
                    ])
                }
            )
        }
    )
})

describe("MissionResourceLoader, when the data is an entry, a list of entries, or { createdAt, data } wrapping either", () => {
    describe.each(supportedShapes)("given $description", ({ wrap }) => {
        it.each(loaderSections)(
            "$methodName reports no errors",
            ({ methodName, serializedEntry }) => {
                const loader = new MissionResourceLoader()

                const errors = loader[methodName](wrap(serializedEntry))

                expect(errors).toEqual([])
            }
        )

        it("addActionsFromJson adds the action", () => {
            const scimitarActionId =
                MissionEngineTestHarnessIds.lini.scimitarActionId
            const loader = new MissionResourceLoader()

            loader.addActionsFromJson(
                wrap(
                    MissionEngineTestHarness.serializedAction(scimitarActionId)
                )
            )

            expect(loader.squaddieActionManager?.has(scimitarActionId)).toBe(
                true
            )
        })
    })

    it.each(loaderSections)(
        "$methodName reports no errors for an empty list",
        ({ methodName }) => {
            const loader = new MissionResourceLoader()

            expect(loader[methodName]([])).toEqual([])
        }
    )
})
