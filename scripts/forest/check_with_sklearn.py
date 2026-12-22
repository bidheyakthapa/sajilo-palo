"""Checks our forest against scikit-learn's, with the same visits and settings.

Run `npm run forest` first. It writes the files this script reads.
It needs scikit-learn, best installed in a virtual environment outside this project.
"""

import json

import numpy
from sklearn.ensemble import RandomForestRegressor


def predict_with_sklearn(table, seed):
    settings = table["settings"]
    forest = RandomForestRegressor(
        n_estimators=settings["treeCount"],
        max_depth=settings["deepestLevel"],
        min_samples_leaf=settings["smallestLeaf"],
        max_features=settings["columnsToTry"],
        random_state=seed,
    )
    forest.fit(table["train"]["numbers"], table["train"]["minutes"])
    return forest.predict(table["test"]["numbers"])


def show_errors(method, predictions, minutes):
    differences = predictions - minutes
    average_error = numpy.abs(differences).mean()
    root_mean_squared_error = numpy.sqrt((differences**2).mean())
    print(f"  {method}: average error {average_error:.3f}, "
          f"root mean squared error {root_mean_squared_error:.3f}")


for name in ["planned", "planned-no-cancer", "more", "more-no-cancer"]:
    with open(f"data/forest/{name}.json", encoding="utf-8") as file:
        table = json.load(file)

    minutes = numpy.array(table["test"]["minutes"])
    ours = numpy.array(table["predictions"])
    seed = table["settings"]["seed"]
    theirs = predict_with_sklearn(table, seed)
    theirs_again = predict_with_sklearn(table, seed + 1)

    print(f"{name} inputs")
    show_errors("our forest", ours, minutes)
    show_errors("scikit-learn", theirs, minutes)
    print(f"  ours and scikit-learn differ by {numpy.abs(ours - theirs).mean():.3f} minutes on average")
    print(f"  two scikit-learn seeds differ by {numpy.abs(theirs - theirs_again).mean():.3f} minutes")
