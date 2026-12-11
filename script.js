const cellColors = {
    "HEK293T": "#4477AA",
    "MCF10A": "#EE7733",
    "MDA-MB-231": "#228833",
    "U87": "#AA3377"
};


const csvFiles = [
    {cellLine: "HEK293T", filename: "GT_FLD_2.csv"},
    {cellLine: "HEK293T", filename: "GT_FLD_5.csv"},
    {cellLine: "HEK293T", filename: "GT_FLD_8.csv"},
    {cellLine: "HEK293T", filename: "GT_FLD_14.csv"},
    {cellLine: "HEK293T", filename: "GT_FLD_23.csv"},
    {cellLine: "HEK293T", filename: "GT_FLD_29.csv"},

    {cellLine: "MCF10A", filename: "GT_FLD_102.csv"},
    {cellLine: "MCF10A", filename: "GT_FLD_103.csv"},
    {cellLine: "MCF10A", filename: "GT_FLD_104.csv"},
    {cellLine: "MCF10A", filename: "GT_FLD_108.csv"},
    {cellLine: "MCF10A", filename: "GT_FLD_106.csv"},
    {cellLine: "MCF10A", filename: "GT_FLD_107.csv"},
    {cellLine: "MCF10A", filename: "GT_FLD_110.csv"},
    {cellLine: "MCF10A", filename: "GT_FLD_111.csv"},
    {cellLine: "MCF10A", filename: "GT_FLD_113.csv"},

    {cellLine: "MDA-MB-231", filename: "GT_FLD_1.csv"},
    {cellLine: "MDA-MB-231", filename: "GT_FLD_2.csv"},
    {cellLine: "MDA-MB-231", filename: "GT_FLD_3.csv"},
    {cellLine: "MDA-MB-231", filename: "GT_FLD_4.csv"},
    {cellLine: "MDA-MB-231", filename: "GT_FLD_5.csv"},
    {cellLine: "MDA-MB-231", filename: "GT_FLD_6.csv"},

    {cellLine: "U87", filename: "GT_FLD_1.csv"},
    {cellLine: "U87", filename: "GT_FLD_2.csv"},
    {cellLine: "U87", filename: "GT_FLD_3.csv"},
    {cellLine: "U87", filename: "GT_FLD_4.csv"}
];

const cellLines = [
    ...new Set(csvFiles.map(file => file.cellLine))
];

const naturalSort = new Intl.Collator(
    undefined,
    {numeric: true}
).compare;

let allRows = [];
let cellSelected = null;
let fieldSelected = "";
let trackSelected = "";
let dataReady = false;

const fieldSelect = d3.select("#field-filter");
const trackSelect = d3.select("#track-filter");


/* ---------------------------------------
   Load and prepare the CSV files
--------------------------------------- */

function numberOrNull(value) {
    if (value == null || String(value).trim() === "") {
        return null;
    }

    const number = Number(value);

    return Number.isFinite(number) ? number : null;
}

function loadFile(file) {
    const match = file.filename.match(/^GT_FLD_(\d+)\.csv$/i);

    if (!match) {
        return Promise.reject(
            new Error("Unrecognized field filename: " + file.filename)
        );
    }

    const path = file.cellLine + "/" + file.filename;

    return d3.csv(path)
        .catch(error => {
            throw new Error(
                "Could not load " + path + ": " + error.message
            );
        })
        .then(rows => {
            const required = [
                "frame_t",
                "track_id",
                "HAS_FUTURE",
                "DISPLACEMENT"
            ];

            const missing = required.filter(
                name => !rows.columns.includes(name)
            );

            if (missing.length) {
                throw new Error(
                    path + " is missing columns: " + missing.join(", ")
                );
            }

            // Git conflict markers appear in the first CSV column.
            const firstColumn = rows.columns[0];

            const conflict = rows.some(row =>
                /^(?:<{7}|={7}|>{7})(?:\s|$)/.test(
                    (row[firstColumn] || "").trim()
                )
            );

            if (conflict) {
                throw new Error(
                    path + " contains unresolved Git merge-conflict markers."
                );
            }

            return rows.map(row => ({
                cellLine: file.cellLine,
                field: match[1],
                track: (row.track_id || "").trim(),
                frame: numberOrNull(row.frame_t),
                displacement: numberOrNull(row.DISPLACEMENT),
                hasFuture:
                    (row.HAS_FUTURE || "").trim().toLowerCase() === "true"
            }));
        });
}


/* ---------------------------------------
   Filter controls
--------------------------------------- */

function setOptions(select, values, allLabel, selected) {
    select.selectAll("option")
        .data(["", ...values], value => value)
        .join("option")
        .attr("value", value => value)
        .text(value => value === "" ? allLabel : value);

    select.property("value", selected);
}

function updateFilters() {
    const cellRows = allRows.filter(row =>
        cellSelected === null || row.cellLine === cellSelected
    );

    const fields = [
        ...new Set(cellRows.map(row => row.field))
    ].sort(naturalSort);

    // If the chosen field does not exist for the newly selected
    // cell line, return to all fields.
    if (fieldSelected && !fields.includes(fieldSelected)) {
        fieldSelected = "";
        trackSelected = "";
    }

    const tracks = [
        ...new Set(
            cellRows
                .filter(row =>
                    !fieldSelected || row.field === fieldSelected
                )
                .map(row => row.track)
                .filter(Boolean)
        )
    ].sort(naturalSort);

    if (trackSelected && !tracks.includes(trackSelected)) {
        trackSelected = "";
    }

    setOptions(
        fieldSelect,
        fields,
        "All fields",
        fieldSelected
    );

    setOptions(
        trackSelect,
        tracks,
        "All tracks",
        trackSelected
    );
}

function matchesFieldAndTrack(row) {
    return (
        (!fieldSelected || row.field === fieldSelected) &&
        (!trackSelected || row.track === trackSelected)
    );
}

function chooseCellLine(cellLine) {
    cellSelected = cellSelected === cellLine ? null : cellLine;

    // Track IDs can repeat in different cell lines.
    trackSelected = "";

    render();
}


/* ---------------------------------------
   Chart 1: Track counts by cell line
--------------------------------------- */

const barWidth = 1150;
const barHeight = 340;

const barMargin = {
    top: 15,
    right: 65,
    bottom: 55,
    left: 90
};

const barInnerWidth =
    barWidth - barMargin.left - barMargin.right;

const barInnerHeight =
    barHeight - barMargin.top - barMargin.bottom;

const barBounds = d3.select("#barchart")
    .attr("viewBox", `0 0 ${barWidth} ${barHeight}`)
    .append("g")
    .attr(
        "transform",
        `translate(${barMargin.left}, ${barMargin.top})`
    );

const barX = d3.scaleLinear()
    .range([0, barInnerWidth]);

const barY = d3.scaleBand()
    .range([0, barInnerHeight])
    .padding(0.45);

const barGrid = barBounds.append("g")
    .attr("transform", `translate(0, ${barInnerHeight})`);

const barXAxis = barBounds.append("g")
    .attr("transform", `translate(0, ${barInnerHeight})`)
    .attr("font-size", 12);

const barYAxis = barBounds.append("g")
    .attr("font-size", 12);

const barMarks = barBounds.append("g");
const barLabels = barBounds.append("g");

barBounds.append("text")
    .attr("x", barInnerWidth / 2)
    .attr("y", barInnerHeight + 42)
    .attr("text-anchor", "middle")
    .attr("font-size", 13)
    .text("Number of Tracks");

function renderBars() {
    if (!dataReady) return;

    const trackSets = new Map(
        cellLines.map(cell => [cell, new Set()])
    );

    allRows.forEach(row => {
        if (row.track && matchesFieldAndTrack(row)) {
            // A track ID can be reused in another field.
            trackSets.get(row.cellLine).add(
                JSON.stringify([row.field, row.track])
            );
        }
    });

    const data = cellLines.map(cellLine => ({
        cellLine,
        tracks: trackSets.get(cellLine).size
    }));

    const direction =
        d3.select("#sortOrder").property("value") === "descending"
            ? -1
            : 1;

    data.sort((a, b) =>
        direction * (a.tracks - b.tracks) ||
        a.cellLine.localeCompare(b.cellLine)
    );

    const maxTracks = d3.max(data, d => d.tracks) || 0;

    const tickCount = Math.min(
        6,
        Math.max(1, maxTracks)
    );

    barX.domain([0, Math.max(1, maxTracks)]).nice();
    barY.domain(data.map(d => d.cellLine));

    barGrid
        .call(
            d3.axisBottom(barX)
                .ticks(tickCount)
                .tickSize(-barInnerHeight)
                .tickFormat("")
        )
        .call(g => g.select(".domain").remove())
        .call(g =>
            g.selectAll("line").attr("stroke", "#e2e5e8")
        );

    barXAxis.call(
        d3.axisBottom(barX)
            .ticks(tickCount)
            .tickFormat(d3.format(",d"))
            .tickSizeOuter(0)
    );

    barYAxis.call(
        d3.axisLeft(barY).tickSizeOuter(0)
    );

    const bars = barMarks
        .selectAll("g.bar-group")
        .data(data, d => d.cellLine)
        .join(enter => {
            const group = enter
                .append("g")
                .attr("class", "bar-group");

            group.append("rect")
                .attr("class", "bar");

            group.append("rect")
                .attr("class", "bar-hit-area");

            return group;
        })
        .attr("opacity", d =>
            !cellSelected || d.cellLine === cellSelected ? 1 : 0.2
        )
        .style("cursor", "pointer")
        .attr("tabindex", 0)
        .attr("role", "button")
        .attr("aria-pressed", d =>
            String(d.cellLine === cellSelected)
        )
        .attr("aria-label", d =>
            `${d.cellLine}: ${d3.format(",d")(d.tracks)} tracks`
        )
        .on("mouseover focus", function(event, d) {
            d3.select(this)
                .attr("stroke", "black")
                .attr("stroke-width", 2);

            d3.select("#status").text(
                `${d.cellLine}: ${d3.format(",d")(d.tracks)} tracks`
            );
        })
        .on("mouseout blur", function() {
            d3.select(this).attr("stroke", "none");

            d3.select("#status").text(
                "Selected: " + (cellSelected || "All cell lines")
            );
        })
        .on("click", (event, d) => {
            chooseCellLine(d.cellLine);
        })
        .on("keydown", (event, d) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                chooseCellLine(d.cellLine);
            }
        });

    bars.select("rect.bar")
        .attr("x", 0)
        .attr("y", d => barY(d.cellLine))
        .attr("width", d => barX(d.tracks))
        .attr("height", barY.bandwidth())
        .attr("fill", d => cellColors[d.cellLine] || "#888");

    // Keep zero-count cell lines clickable.
    bars.select("rect.bar-hit-area")
        .attr("x", 0)
        .attr("y", d => barY(d.cellLine))
        .attr("width", d => Math.max(10, barX(d.tracks)))
        .attr("height", barY.bandwidth())
        .attr("fill", "transparent");

    barLabels.selectAll("text.value-label")
        .data(data, d => d.cellLine)
        .join("text")
        .attr("class", "value-label")
        .attr("x", d => barX(d.tracks) + 8)
        .attr("y", d =>
            barY(d.cellLine) + barY.bandwidth() / 2
        )
        .attr("dominant-baseline", "middle")
        .attr("font-size", 12)
        .attr("pointer-events", "none")
        .attr("opacity", d =>
            !cellSelected || d.cellLine === cellSelected ? 1 : 0.35
        )
        .text(d => d3.format(",d")(d.tracks));

    d3.select("#status").text(
        "Selected: " + (cellSelected || "All cell lines")
    );
}


/* ---------------------------------------
   Shared dimensions for lower charts
--------------------------------------- */

const chartWidth = 760;
const chartHeight = 340;

const chartMargin = {
    top: 30,
    right: 40,
    bottom: 55,
    left: 90
};

const innerWidth =
    chartWidth - chartMargin.left - chartMargin.right;

const innerHeight =
    chartHeight - chartMargin.top - chartMargin.bottom;


/* ---------------------------------------
   Chart 2: Future counts by frame
--------------------------------------- */

const futureBounds = d3.select("#future-chart")
    .attr("viewBox", `0 0 ${chartWidth} ${chartHeight}`)
    .append("g")
    .attr(
        "transform",
        `translate(${chartMargin.left}, ${chartMargin.top})`
    );

const futureX = d3.scaleBand()
    .range([0, innerWidth])
    .padding(0.2);

const futureY = d3.scaleLinear()
    .range([innerHeight, 0]);

const futureXAxis = futureBounds.append("g")
    .attr("transform", `translate(0, ${innerHeight})`)
    .attr("font-size", 11);

const futureYAxis = futureBounds.append("g");

futureBounds.append("text")
    .attr("x", innerWidth / 2)
    .attr("y", innerHeight + 42)
    .attr("text-anchor", "middle")
    .attr("font-size", 13)
    .text("Frame Number");

const futureLayers = futureBounds.append("g");

const futureTotal = futureBounds.append("text")
    .attr("x", 0)
    .attr("y", -10)
    .attr("font-size", 14)
    .attr("font-weight", "bold");

let currentFutureData = [];

const brush = d3.brushX()
    .extent([[0, 0], [innerWidth, innerHeight]])
    .on("end", event => {
        if (!event.selection) {
            futureTotal.text(
                "Drag across bars to calculate total"
            );
            return;
        }

        const [x0, x1] = event.selection;

        const total = d3.sum(currentFutureData, d => {
            const x = futureX(d.frame);

            const overlaps =
                x + futureX.bandwidth() >= x0 && x <= x1;

            return overlaps ? d.total : 0;
        });

        futureTotal.text(
            "Selected Future Count: " + d3.format(",d")(total)
        );
    });

const brushGroup = futureBounds.append("g")
    .attr("class", "brush")
    .call(brush);

function renderFuture(rows) {
    const grouped = d3.rollup(
        rows.filter(row =>
            row.frame !== null && row.hasFuture
        ),
        group => group.length,
        row => row.frame,
        row => row.cellLine
    );

    currentFutureData = Array.from(
        grouped,
        ([frame, counts]) => ({
            frame,
            counts,
            total: d3.sum(counts.values())
        })
    ).sort((a, b) => a.frame - b.frame);

    // Set the new scale domains.
    futureX.domain(
        currentFutureData.map(d => d.frame)
    );

    const maxFuture =
        d3.max(currentFutureData, d => d.total) || 0;

    futureY
        .domain([0, Math.max(1, maxFuture)])
        .nice();

    const step = Math.max(
        1,
        Math.ceil(currentFutureData.length / 15)
    );

    // Clear the old brush selection. Disable brushing briefly
    // while the bars are moving to their new positions.
    brushGroup.call(brush.move, null);
    brushGroup.style("pointer-events", "none");

    const animation = d3.transition("future")
        .duration(600)
        .ease(d3.easeCubicInOut);

    // Animate the x-axis.
    futureXAxis
        .interrupt("future")
        .transition(animation)
        .call(
            d3.axisBottom(futureX).tickValues(
                futureX.domain().filter(
                    (frame, index) => index % step === 0
                )
            )
        )
        .on("end", () => {
            brushGroup.style("pointer-events", null);
        });

    // Animate the y-axis.
    futureYAxis
        .interrupt("future")
        .transition(animation)
        .call(
            d3.axisLeft(futureY)
                .ticks(Math.min(6, Math.max(1, maxFuture)))
                .tickFormat(d3.format(",d"))
        );

    const stacked = d3.stack()
        .keys(cellLines)
        .value((d, key) => d.counts.get(key) || 0)(
            currentFutureData
        );

    const layers = futureLayers
        .selectAll("g.future-layer")
        .data(stacked, d => d.key)
        .join("g")
        .attr("class", "future-layer")
        .attr("fill", d => cellColors[d.key] || "#888");

    // Stop any earlier bar animation before starting another.
    layers.selectAll("rect")
        .interrupt("future");

    const bars = layers.selectAll("rect")
        .data(d => d, d => d.data.frame);

    // Animate bars that no longer have matching data out.
    bars.exit()
        .transition(animation)
        .attr("y", futureY(0))
        .attr("height", 0)
        .attr("opacity", 0)
        .remove();

    // Start new bars at zero height.
    const newBars = bars.enter()
        .append("rect")
        .attr("x", d => futureX(d.data.frame))
        .attr("width", futureX.bandwidth())
        .attr("y", futureY(0))
        .attr("height", 0)
        .attr("opacity", 0);

    // Animate both new and existing bars.
    newBars.merge(bars)
        .transition(animation)
        .attr("x", d => futureX(d.data.frame))
        .attr("width", futureX.bandwidth())
        .attr("y", d => futureY(d[1]))
        .attr("height", d =>
            futureY(d[0]) - futureY(d[1])
        )
        .attr("opacity", 1);

    d3.select("#future-status").text(
        currentFutureData.length
            ? ""
            : "No rows with HAS_FUTURE = True match the current filters."
    );
}


/* ---------------------------------------
   Chart 3: Average displacement by frame
--------------------------------------- */

const displacementBounds = d3.select("#displacement-chart")
    .attr("viewBox", `0 0 ${chartWidth} ${chartHeight}`)
    .append("g")
    .attr(
        "transform",
        `translate(${chartMargin.left}, ${chartMargin.top})`
    );

const displacementX = d3.scaleLinear()
    .range([0, innerWidth]);

const displacementY = d3.scaleLinear()
    .range([innerHeight, 0]);

const displacementXAxis = displacementBounds.append("g")
    .attr("transform", `translate(0, ${innerHeight})`);

const displacementYAxis = displacementBounds.append("g");

displacementBounds.append("text")
    .attr("x", innerWidth / 2)
    .attr("y", innerHeight + 42)
    .attr("text-anchor", "middle")
    .attr("font-size", 13)
    .text("Frame");

displacementBounds.append("text")
    .attr("transform", "rotate(-90)")
    .attr("x", -innerHeight / 2)
    .attr("y", -60)
    .attr("text-anchor", "middle")
    .attr("font-size", 13)
    .text("Average Displacement");

const displacementMarks = displacementBounds.append("g");

function renderDisplacement(rows) {
    const grouped = d3.rollups(
        rows.filter(row =>
            row.frame !== null &&
            row.displacement !== null
        ),
        group => d3.mean(
            group,
            row => row.displacement
        ),
        row => row.cellLine,
        row => row.frame
    );

    const series = grouped.map(([cellLine, frames]) => ({
        cellLine,

        values: frames
            .map(([frame, displacement]) => ({
                frame,
                displacement
            }))
            .sort((a, b) => a.frame - b.frame)
    }));

    const points = series.flatMap(d => d.values);

    let xDomain = points.length
        ? d3.extent(points, d => d.frame)
        : [0, 1];

    if (xDomain[0] === xDomain[1]) {
        xDomain = [
            xDomain[0] - 0.5,
            xDomain[1] + 0.5
        ];
    }

    displacementX.domain(xDomain);

    displacementY
        .domain([
            0,
            d3.max(points, d => d.displacement) || 1
        ])
        .nice();

    displacementXAxis.call(
        d3.axisBottom(displacementX).ticks(6)
    );

    displacementYAxis.call(
        d3.axisLeft(displacementY).ticks(6)
    );

    const line = d3.line()
        .x(d => displacementX(d.frame))
        .y(d => displacementY(d.displacement));

    displacementMarks.selectAll("path.displacement-line")
        .data(series, d => d.cellLine)
        .join("path")
        .attr("class", "displacement-line")
        .attr("fill", "none")
        .attr("stroke", d =>
            cellColors[d.cellLine] || "#888"
        )
        .attr("stroke-width", 2)
        .attr("d", d => line(d.values));

    // A series with one point needs a visible marker.
    displacementMarks.selectAll("circle.single-point")
        .data(
            series.filter(d => d.values.length === 1),
            d => d.cellLine
        )
        .join("circle")
        .attr("class", "single-point")
        .attr("r", 3.5)
        .attr("fill", d =>
            cellColors[d.cellLine] || "#888"
        )
        .attr("cx", d =>
            displacementX(d.values[0].frame)
        )
        .attr("cy", d =>
            displacementY(d.values[0].displacement)
        );

    d3.select("#displacement-status").text(
        points.length
            ? ""
            : "No displacement data matches the current filters."
    );
}


/* ---------------------------------------
   Render all three charts
--------------------------------------- */

function render() {
    if (!dataReady) return;

    updateFilters();

    const visibleRows = allRows.filter(row =>
        (
            cellSelected === null ||
            row.cellLine === cellSelected
        ) &&
        matchesFieldAndTrack(row)
    );

    renderBars();
    renderFuture(visibleRows);
    renderDisplacement(visibleRows);

    d3.select("#filter-status").text(
        "Showing " +
        d3.format(",d")(visibleRows.length) +
        " data rows."
    );
}


/* ---------------------------------------
   Control events
--------------------------------------- */

fieldSelect.on("change", function() {
    fieldSelected = this.value;

    // Track IDs can repeat in different fields.
    trackSelected = "";

    render();
});

trackSelect.on("change", function() {
    trackSelected = this.value;
    render();
});

d3.select("#reset-filters").on("click", () => {
    fieldSelected = "";
    trackSelected = "";
    render();
});

d3.select("#sortOrder").on("change", renderBars);

// The original Reset button clears the cell-line selection.
d3.select("#reset").on("click", () => {
    cellSelected = null;
    trackSelected = "";
    render();
});


/* ---------------------------------------
   Load data and display the dashboard
--------------------------------------- */

Promise.all(csvFiles.map(loadFile))
    .then(files => {
        allRows = files.flat();
        dataReady = true;

        fieldSelect.property("disabled", false);
        trackSelect.property("disabled", false);

        d3.select("#reset-filters")
            .property("disabled", false);

        render();
    })
    .catch(error => {
        d3.select("#filter-status").text(error.message);

        d3.select("#status")
            .text("The charts could not be loaded.");

        d3.select("#future-status")
            .text("The charts could not be loaded.");

        d3.select("#displacement-status")
            .text("The charts could not be loaded.");

        console.error(error);
    });