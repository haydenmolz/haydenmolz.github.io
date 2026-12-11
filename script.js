var cellSelected = null

var cellColors = {
    "HEK293T": "#4477AA",
    "MCF10A": "#EE7733",
    "MDA-MB-231": "#228833",
    "U87": "#AA3377"
}

d3.csv("summary.csv").then(function(rawData){

    var data = d3.rollups(rawData,
        function(d){
            return d3.sum(d, function(row){ return +row.tracks; })
        },
        function(d){ return d.cell_line; }
    ).map(function(d){
        return {cellLine: d[0], tracks: d[1]}
    })

    data.sort(function(a,b){ return a.tracks - b.tracks; })

    var dimensions = ({
        width: 1150,
        height: 340,
        margin: {
            top: 15,
            right: 65,
            bottom: 55,
            left: 90
        }
    })

    var svg = d3.select("#barchart")
        .attr("viewBox", `0 0 ${dimensions.width} ${dimensions.height}`)

    dimensions.boundedWidth = dimensions.width - dimensions.margin.right - dimensions.margin.left
    dimensions.boundedHeight = dimensions.height - dimensions.margin.top - dimensions.margin.bottom

    var xScale = d3.scaleLinear()
        .domain([0, d3.max(data, function(d){ return d.tracks; })])
        .range([0, dimensions.boundedWidth])
        .nice()

    var yScale = d3.scaleBand()
        .domain(data.map(function(d){ return d.cellLine; }))
        .range([0, dimensions.boundedHeight])
        .padding(0.45)

    var bounds = svg.append("g")
        .style("transform", `translate(${dimensions.margin.left}px, ${dimensions.margin.top}px)`)

    // Grid lines
    bounds.append("g")
        .attr("transform", `translate(0, ${dimensions.boundedHeight})`)
        .call(d3.axisBottom(xScale).ticks(6)
            .tickSize(-dimensions.boundedHeight).tickFormat(""))
        .call(function(g){ g.select(".domain").remove(); })
        .call(function(g){ g.selectAll("line").attr("stroke", "#e2e5e8"); })

    var bars = bounds
        .selectAll(".bar")
        .data(data)
        .enter()
        .append("rect")
        .attr("class", "bar")
        .attr("x", 0)
        .attr("y", function(d){ return yScale(d.cellLine); })
        .attr("width", function(d){ return xScale(d.tracks); })
        .attr("height", yScale.bandwidth())
        .attr("fill", function(d){ return cellColors[d.cellLine] || "#888"; })
        .style("cursor", "pointer")
        .attr("tabindex", 0)
        .attr("role", "button")
        .attr("aria-pressed", "false")
        .attr("aria-label", function(d){
            return d.cellLine + ": " + d.tracks + " tracks";
        })

    var labels = bounds
        .selectAll(".value-label")
        .data(data)
        .enter()
        .append("text")
        .attr("class", "value-label")
        .attr("x", function(d){ return xScale(d.tracks) + 8; })
        .attr("y", function(d){ return yScale(d.cellLine) + yScale.bandwidth()/2; })
        .attr("dominant-baseline", "middle")
        .attr("font-size", 12)
        .attr("pointer-events", "none")
        .text(function(d){ return d3.format(",d")(d.tracks); })

    var xAxis = d3.axisBottom(xScale)
        .ticks(6)
        .tickFormat(d3.format(",d"))
        .tickSizeOuter(0)

    bounds.append("g")
        .attr("transform", `translate(0, ${dimensions.boundedHeight})`)
        .call(xAxis)
        .attr("font-size", 12)
        
    var yAxis = d3.axisLeft(yScale)
    .tickSizeOuter(0)

var yAxisGroup = bounds.append("g")
    .call(yAxis)
    .attr("font-size", 12)


    bounds.append("text")
        .attr("x", dimensions.boundedWidth/2)
        .attr("y", dimensions.boundedHeight + 42)
        .attr("text-anchor", "middle")
        .attr("font-size", 13)
        .text("Number of Tracks")
    
    // Sorting widget
    d3.select("#sortOrder").on("change", function(){

    var sortOrder = this.value

    if(sortOrder === "ascending"){
        data.sort(function(a,b){
            return a.tracks - b.tracks;
        })
    } else {
        data.sort(function(a,b){
            return b.tracks - a.tracks;
        })
    }

    // Update y-scale
    yScale.domain(data.map(function(d){
        return d.cellLine;
    }))

    // Update bars
    bars.transition("sort")
        .duration(600)
        .attr("y", function(d){
            return yScale(d.cellLine);
        })

    // Update value labels
    labels.transition("sort")
        .duration(600)
        .attr("y", function(d){
            return yScale(d.cellLine) 
                + yScale.bandwidth()/2;
        })

    // Update y-axis
    yAxisGroup.transition("sort")
        .duration(600)
        .call(yAxis)
    })

    // Mouse interactions
    bars.on("mouseover focus", function(event,d){
        d3.select(this)
            .attr("stroke", "black")
            .attr("stroke-width", 2)

        text.text(d.cellLine + ": " + d3.format(",d")(d.tracks) + " tracks")
    })

    bars.on("mouseout blur", function(){
        d3.select(this).attr("stroke", "none")

        text.text("Selected: " + (cellSelected || "All cell lines"))
    })

    bars.on("click", function(event,d){
        selectCellLine(d.cellLine)
    })

    bars.on("keydown", function(event,d){
        if(event.key === "Enter" || event.key === " "){
            event.preventDefault()
            selectCellLine(d.cellLine)
        }
    })

    d3.select("#reset").on("click", function(){
        cellSelected = null
        updateSelection()
    })

    function selectCellLine(cellLine){
        if(cellSelected === cellLine){
            cellSelected = null
        } else {
            cellSelected = cellLine
        }

        updateSelection()
    }

    function updateSelection(){

        bars.attr("aria-pressed", function(d){
            return d.cellLine === cellSelected;
        })

        bars.transition()
            .duration(200)
            .attr("opacity", function(d){
                if(cellSelected === null || d.cellLine === cellSelected){
                    return 1;
                }
                return 0.2;
            })

        labels.attr("opacity", function(d){
            if(cellSelected === null || d.cellLine === cellSelected){
                return 1;
            }
            return 0.35;
        })


        document.dispatchEvent(new CustomEvent("cellLineChanged", {
            detail: cellSelected
        }))
    }

}).catch(function(error){
    d3.select("#status").text("Could not load summary.csv.")
    console.error(error)
})


var csvFiles = [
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
]

var displacementDimensions = {
    width: 760,
    height: 340,
    margin: {
        top: 30,
        right: 40,
        bottom: 55,
        left: 90
    }
};

var displacementWidth = displacementDimensions.width -
    displacementDimensions.margin.left -
    displacementDimensions.margin.right;

var displacementHeight = displacementDimensions.height -
    displacementDimensions.margin.top -
    displacementDimensions.margin.bottom;

var displacementSvg = d3.select("#displacement-chart")
    .attr(
        "viewBox",
        `0 0 ${displacementDimensions.width} ${displacementDimensions.height}`
    );

var displacementBounds = displacementSvg.append("g")
    .attr(
        "transform",
        `translate(${displacementDimensions.margin.left}, ` +
        `${displacementDimensions.margin.top})`
    );

// Load all CSV files and attach the cell line to each row.
Promise.all(csvFiles.map(function(file) {
    return d3.csv(file.cellLine + "/" + file.filename).then(function(rows) {
        return rows.map(function(row) {
            return {
                cellLine: file.cellLine,
                frame: row.frame_t,
                displacement: row.DISPLACEMENT
            };
        });
    });
})).then(function(fileData) {

    var rows = fileData.flat().filter(function(row) {
        return row.frame != null &&
            row.frame.trim() !== "" &&
            row.displacement != null &&
            row.displacement.trim() !== "" &&
            Number.isFinite(Number(row.frame)) &&
            Number.isFinite(Number(row.displacement));
    });

    // Average all rows for each combination of cell line and frame.
    var grouped = d3.rollups(
        rows,
        function(group) {
            return d3.mean(group, function(row) {
                return Number(row.displacement);
            });
        },
        function(row) {
            return row.cellLine;
        },
        function(row) {
            return Number(row.frame);
        }
    );

    var series = grouped.map(function(cellGroup) {
        return {
            cellLine: cellGroup[0],
            values: cellGroup[1].map(function(frameGroup) {
                return {
                    frame: Number(frameGroup[0]),
                    averageDisplacement: frameGroup[1]
                };
            }).sort(function(a, b) {
                return a.frame - b.frame;
            })
        };
    });

    if (series.length === 0) {
        d3.select("#displacement-status")
            .text("No valid displacement data was found.");
        return;
    }

    var allPoints = series.flatMap(function(group) {
        return group.values;
    });

    var xScale = d3.scaleLinear()
        .domain(d3.extent(allPoints, function(d) {
            return d.frame;
        }))
        .range([0, displacementWidth]);

    var yScale = d3.scaleLinear()
        .domain([0, d3.max(allPoints, function(d) {
            return d.averageDisplacement;
        }) || 1])
        .nice()
        .range([displacementHeight, 0]);

    displacementBounds.append("g")
        .attr("transform", `translate(0, ${displacementHeight})`)
        .call(d3.axisBottom(xScale).ticks(6));

    displacementBounds.append("g")
        .call(d3.axisLeft(yScale).ticks(6));

    displacementBounds.append("text")
        .attr("x", displacementWidth / 2)
        .attr("y", displacementHeight + 42)
        .attr("text-anchor", "middle")
        .attr("font-size", 13)
        .text("Frame");

    displacementBounds.append("text")
        .attr("transform", "rotate(-90)")
        .attr("x", -displacementHeight / 2)
        .attr("y", -60)
        .attr("text-anchor", "middle")
        .attr("font-size", 13)
        .text("Average Displacement");

    var line = d3.line()
        .x(function(d) {
            return xScale(d.frame);
        })
        .y(function(d) {
            return yScale(d.averageDisplacement);
        });

    var lines = displacementBounds.selectAll(".displacement-line")
        .data(series)
        .enter()
        .append("path")
        .attr("class", "displacement-line")
        .attr("fill", "none")
        .attr("stroke", function(d) {
            return cellColors[d.cellLine] || "#888";
        })
        .attr("stroke-width", 2)
        .attr("d", function(d) {
            return line(d.values);
        });

    // Use the selection already maintained by your first graph.
    function updateDisplacementSelection(selectedCellLine) {
        lines.attr("display", function(d) {
            return selectedCellLine === null ||
                d.cellLine === selectedCellLine
                ? null
                : "none";
        });
    }

    // Apply any selection made while the CSV files were loading.
    updateDisplacementSelection(cellSelected);

    document.addEventListener("cellLineChanged", function(event) {
        updateDisplacementSelection(event.detail);
    });

    

}).catch(function(error) {
    d3.select("#displacement-status")
        .text("Could not load one or more displacement CSV files. Check the file paths.");
    console.error(error);
});

var futureDimensions = {
    width: 760,
    height: 340,
    margin: {
        top: 30,
        right: 40,
        bottom: 55,
        left: 90
    }
};

var futureWidth = futureDimensions.width -
    futureDimensions.margin.left -
    futureDimensions.margin.right;

var futureHeight = futureDimensions.height -
    futureDimensions.margin.top -
    futureDimensions.margin.bottom;

var futureSvg = d3.select("#future-chart")
    .attr("viewBox",
        `0 0 ${futureDimensions.width} ${futureDimensions.height}`);

var futureBounds = futureSvg.append("g")
    .attr("transform",
        `translate(${futureDimensions.margin.left}, ${futureDimensions.margin.top})`);


Promise.all(csvFiles.map(function(file) {
    return d3.csv(file.cellLine + "/" + file.filename).then(function(rows) {
        return rows.map(function(row) {
            return {
                frame: row.frame_t,
                future: row.HAS_FUTURE,
                cellLine: file.cellLine,
            };
        });
    });
})).then(function(fileData) {

    var rows = fileData.flat().filter(function(row) {
        return row.frame != null &&
            row.frame.trim() !== "" &&
            Number.isFinite(Number(row.frame)) &&
            row.future != null &&
            row.future.trim().toLowerCase() === "true";
    });

    var data = d3.rollups(
        rows,
        function(group) {
            return group.length;
        },
        function(row) {
            return row.frame;
        },
        function(row) {
            return row.cellLine;
        }
    ).map(function(frameGroup) {
        return {
            frame: frameGroup[0],
            values: frameGroup[1].map(function(cellGroup) {
                return {
                    cellLine: cellGroup[0],
                    futureCount: cellGroup[1]
                };
            })
        };
    }).sort(function(a, b) {
        return a.frame - b.frame;
    });

    console.log("Future counts per frame:", data);

    var activeCellLine = null;

    if (data.length === 0) {
        d3.select("#future-status")
            .text("No TRUE values were found.");
        return;
    }

    var cellLines = Object.keys(cellColors);

    var stack = d3.stack()
                .keys(cellLines)
                .value(function(d, key) {
                    var cell = d.values.find(function(f) {
                        return f.cellLine === key;
                    });
                    return cell ? cell.futureCount : 0;
                });

    var stackedData = stack(data);
  
    var xScale = d3.scaleBand()
        .domain(data.map(function(d) {
            return d.frame;
        }))
        .range([0, futureWidth])
        .padding(0.2);

    var yScale = d3.scaleLinear()
        .domain([0, 1])
        .range([futureHeight, 0]);

    var bars = futureBounds.selectAll(".future-layer")
                .data(stackedData)
                .enter()
                .append("g")
                .attr("class", "future-layer")
                .attr("fill", function(d) { return cellColors[d.key]; })

    bars.selectAll("rect")
        .data(function(d) { return d; })
        .enter()
        .append("rect")
        .attr("class", "future-bar")
        .attr("x", function(d) { return xScale(d.data.frame); })
        .attr("width", xScale.bandwidth())
        .attr("y", function(d) { return yScale(d[1]); })
        .attr("height", function(d) { return yScale(d[0]) - yScale(d[1]); });

    var futureTotalText = futureBounds.append("text")
                                        .attr("x", 0)
                                        .attr("y", -10)
                                        .attr("font-size", 14)
                                        .attr("font-weight", "bold")
                                        .text("Drag across bars to calculate total");

    var brush = d3.brushX()
                .extent([[0, 0], [futureWidth, futureHeight]])
                .on("end", function(event) {

                    if (!event.selection) {
                        futureTotalText.text("Drag across bars to calculate total");
                        return;
                    }

                    var x0 = event.selection[0];
                    var x1 = event.selection[1];

                    var selectedFrames = data.filter(function(d) {
                        var x = xScale(d.frame);

                        if (x === undefined) { return false; }

                        return x + xScale.bandwidth() >= x0 && x <= x1;
                    });

                    var total = selectedFrames.reduce(function(sum, d) {
                        
                        if(activeCellLine === null) {
                            return sum + d.values.reduce(function(cellSum, cell) {
                                return cellSum + cell.futureCount;
                            }, 0);
                        } else {

                            var cell = d.values.find(function(f) {
                                return f.cellLine === activeCellLine;
                            });

                            return sum + (cell ? cell.futureCount : 0);
                        }
                    }, 0);

                    futureTotalText.text("Selected Future Count: " + total);
                });

    var brushGroup = futureBounds.append("g")
                                .attr("class", "brush")
                                .call(brush);



    function updateFuture(selectedCellLine) {
        var display;

        activeCellLine = selectedCellLine;

        if(selectedCellLine === null) {
            display = stackedData;

            xScale.domain(data.map(function(d) { return d.frame; }));
            yScale.domain([0, d3.max(stackedData, function(d) {
                return d3.max(d, function(s) {
                    return s[1];
                });
            }) || 1
            ]).nice();
        } else {
            var selectedData = data.map(function(f) {
                var cell = f.values.find(function(s) {
                    return s.cellLine === selectedCellLine;
                });

                return {
                    frame: f.frame,
                    futureCount: cell ? cell.futureCount : 0

                };
            }).filter(function(d) {
                return d.futureCount > 0;
            });

            display = selectedData;


            xScale.domain(selectedData.map(function(d) { return d.frame; }));
            yScale.domain([0, d3.max(selectedData, function(d) { return d.futureCount; }) || 1]).nice();
        }


        futureXAxis.transition()   
                    .duration(300)
                    .call(d3.axisBottom(xScale)
                    .tickValues(
                        xScale.domain().filter(function(d, i) {
                                                return i % Math.ceil(xScale.domain().length / 15) === 0;
                                            })
                    ));

        futureYAxis.transition()   
                    .duration(300)
                    .call(d3.axisLeft(yScale).ticks(6));


        if(selectedCellLine === null) {
            bars.selectAll("rect")
                .transition()
                .duration(300)
                .attr("x", function(d) { return xScale(d.data.frame); })
                .attr("y", function(d) { return yScale(d[1]); })
                .attr("height", function(d) { return yScale(d[0]) - yScale(d[1]); });

                bars.attr("display", null);
        } else {
            
            bars.attr("display", function(d) { return d.key === selectedCellLine ? null : "none"; });

            bars.selectAll("rect")
                .transition()
                .duration(300)
                .attr("x", function(d) { return xScale(d.data.frame); })
                .attr("y", function(d) {
                    var count = d.data.values.find(function(v) { return v.cellLine === selectedCellLine; });

                    var value = count ? count.futureCount : 0;

                    return yScale(value);
                    })
                    .attr("height", function(d) {
                        var count = d.data.values.find(function(v) { return v.cellLine === selectedCellLine; });

                        var value = count ? count.futureCount : 0;

                        return futureHeight - yScale(value);
                    });
        }

        brushGroup.call(brush.move, null);

    }


    var futureXAxis = futureBounds.append("g")
                                    .attr("transform", `translate(0, ${futureHeight})`)
                                    .call(d3.axisBottom(xScale)
                                        .tickValues(
                                            xScale.domain().filter(function(d, i) {
                                                return i % Math.ceil(data.length / 15) === 0;
                                            })
                                        )
                                    )
                                    .attr("font-size", 11);
    
    futureBounds.append("text")
                .attr("x", futureWidth / 2)
                .attr("y", futureHeight + 42)
                .attr("text-anchor", "middle")
                .attr("font-size", 13)
                .text("Frame Number");                                

    var futureYAxis = futureBounds.append("g")
                                .call(d3.axisLeft(yScale).ticks(6));

    document.addEventListener("cellLineChanged", function(event) { updateFuture(event.detail); });

    updateFuture(null);

}).catch(function(error) {
    d3.select("#future-status")
        .text("Could not load CSV files.");
    console.error(error);
});
