
import GtfsRealtimeBindings from "gtfs-realtime-bindings";

// Interface to represent a train arrival
interface TrainArrival {
    routeId: string;
    stopId: string;
    direction: "northbound" | "southbound";
    arrivalTimestamp: number;
    etaMinutes: number;
}

const MTA_URL =
    "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs";

async function testMtaApi() {
    const response = await fetch(MTA_URL, {
        signal: AbortSignal.timeout(10000),
    });

    console.log("HTTP Status:", response.status);
    console.log("Success:", response.ok);

    if (!response.ok) {
        throw new Error(`MTA API failed: ${response.status}`);
    }

    const buffer = await response.arrayBuffer();

    console.log("Response size:", buffer.byteLength, "bytes");

    // Convert raw binary memory into a typed array
    const bytes = new Uint8Array(buffer);

    // Decode the Protocol Buffer response
    const feed =
        GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(
            bytes
        );
    // Inspect the decoded feed
    console.log("Total entities:", feed.entity.length);
    console.log("Feed header:", feed.header);

    const arrivals: TrainArrival[] = []; // Array to hold train arrivals
    for (const entity of feed.entity) {
        const tripUpdate = entity.tripUpdate;

        if (!tripUpdate) continue;

        const routeId = tripUpdate.trip.routeId;

        if (routeId !== "6") continue;

        const now = Math.floor(Date.now() / 1000); // Current time(Milliseconds) in seconds
        for (const stop of tripUpdate.stopTimeUpdate ?? []) {
            if (
                stop.stopId !== "628N" &&
                stop.stopId !== "628S"
            ) {
                continue;
            }

            if (stop.arrival?.time == null) continue;

            const arrivalTimestamp = Number(stop.arrival.time);

            if (!Number.isFinite(arrivalTimestamp)) continue;

            if (arrivalTimestamp < now) continue;

            const etaSeconds = arrivalTimestamp - now;

            const etaMinutes = Math.ceil(etaSeconds / 60);
            
            arrivals.push({
                routeId: routeId,
                stopId: stop.stopId,
                direction:
                    stop.stopId === "628N"
                        ? "northbound"
                        : "southbound",
                arrivalTimestamp: arrivalTimestamp,
                etaMinutes: etaMinutes,
            });
        }
    }

    // Train arrivals sorting by arrivalTimestamp
    const sorted_arrivals:TrainArrival[] = arrivals.sort((a,b)=> a.arrivalTimestamp - b.arrivalTimestamp);
    // Log 10 Sorted arrivals from the lowest ETA to the highest ETA 
    console.log(sorted_arrivals.slice(0, 10))
    


}


// Calling the function and handling errors
testMtaApi().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
